from __future__ import annotations

import hashlib
import os
import secrets
from pathlib import Path

from mutagen import File as MutagenFile
from mutagen import MutagenError
from sqlalchemy.orm import Session

from potyk_mu_api.app_setting_model import AppSetting
from potyk_mu_api.config import settings
from potyk_mu_api.schemas import AppSettings, Track

MUSIC_DIR_KEY = "music_dir"

AUDIO_EXTENSIONS = {
    ".aac",
    ".flac",
    ".m4a",
    ".mp3",
    ".ogg",
    ".opus",
    ".wav",
    ".webm",
}

MEDIA_TYPES = {
    ".aac": "audio/aac",
    ".flac": "audio/flac",
    ".m4a": "audio/mp4",
    ".mp3": "audio/mpeg",
    ".ogg": "audio/ogg",
    ".opus": "audio/ogg",
    ".wav": "audio/wav",
    ".webm": "audio/webm",
}


class LibraryError(Exception):
    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.status_code = status_code


_index_root: Path | None = None
_index: dict[str, Path] = {}


def invalidate_library_cache() -> None:
    global _index_root, _index
    _index_root = None
    _index = {}


def _normalize_music_dir(raw: str) -> Path:
    text = raw.strip()
    if not text:
        raise LibraryError("Укажите путь к каталогу с аудио")
    path = Path(text).expanduser()
    if not path.is_absolute():
        raise LibraryError("Нужен абсолютный путь, например E:\\Users\\GANSOR\\Music")
    try:
        resolved = path.resolve()
    except OSError as exc:
        raise LibraryError("Не удалось открыть каталог") from exc
    if not resolved.is_dir():
        raise LibraryError("Каталог не найден")
    return resolved


def get_music_dir_value(session: Session) -> str:
    row = session.get(AppSetting, MUSIC_DIR_KEY)
    if row is not None and row.value.strip():
        return row.value.strip()
    return str(settings.default_music_dir)


def read_settings(session: Session) -> AppSettings:
    return AppSettings(music_dir=get_music_dir_value(session))


def save_settings(session: Session, *, music_dir: str) -> AppSettings:
    resolved = _normalize_music_dir(music_dir)
    stored = str(resolved)
    row = session.get(AppSetting, MUSIC_DIR_KEY)
    if row is None:
        session.add(AppSetting(key=MUSIC_DIR_KEY, value=stored))
    else:
        row.value = stored
        session.add(row)
    session.commit()
    invalidate_library_cache()
    return AppSettings(music_dir=stored)


def resolve_music_root(session: Session) -> Path:
    return _normalize_music_dir(get_music_dir_value(session))


def _track_id_for(relative_posix: str) -> str:
    return hashlib.sha256(relative_posix.encode("utf-8")).hexdigest()[:32]


def _scan_library(root: Path) -> dict[str, Path]:
    index: dict[str, Path] = {}
    for dirpath, _dirnames, filenames in os.walk(root, followlinks=False):
        current = Path(dirpath)
        for name in filenames:
            path = current / name
            if path.suffix.lower() not in AUDIO_EXTENSIONS:
                continue
            try:
                resolved = path.resolve()
            except OSError:
                continue
            if not resolved.is_file() or not resolved.is_relative_to(root):
                continue
            relative = resolved.relative_to(root).as_posix()
            index[_track_id_for(relative)] = resolved
    return index


def get_library_index(session: Session) -> tuple[Path, dict[str, Path]]:
    global _index_root, _index
    root = resolve_music_root(session)
    if _index_root != root or not _index:
        _index = _scan_library(root)
        _index_root = root
    return root, _index


def _first_tag(audio: object, key: str) -> str | None:
    getter = getattr(audio, "get", None)
    if not callable(getter):
        return None
    value = getter(key)
    if isinstance(value, list) and value:
        text = str(value[0]).strip()
        return text or None
    if isinstance(value, str):
        text = value.strip()
        return text or None
    return None


def read_track_tags(path: Path) -> tuple[str, str | None]:
    title = path.stem
    artist: str | None = None
    try:
        audio = MutagenFile(path, easy=True)
    except MutagenError, OSError, ValueError:
        return title, artist
    if audio is None:
        return title, artist
    tagged_title = _first_tag(audio, "title")
    tagged_artist = _first_tag(audio, "artist")
    if tagged_title:
        title = tagged_title
    if tagged_artist:
        artist = tagged_artist
    return title, artist


def _to_track(track_id: str, path: Path) -> Track:
    title, artist = read_track_tags(path)
    suffix = path.suffix.lower()
    return Track(
        id=track_id,
        title=title,
        artist=artist,
        filename=path.name,
        media_type=MEDIA_TYPES.get(suffix, "application/octet-stream"),
    )


def pick_random_track(session: Session) -> Track:
    _root, index = get_library_index(session)
    if not index:
        raise LibraryError("В каталоге нет аудиофайлов", status_code=404)
    track_id = secrets.choice(list(index.keys()))
    path = index[track_id]
    return _to_track(track_id, path)


def get_track_file(session: Session, *, track_id: str) -> tuple[Track, Path]:
    root, index = get_library_index(session)
    path = index.get(track_id)
    if path is None:
        # Файл мог появиться после прошлого скана — один повторный обход.
        invalidate_library_cache()
        root, index = get_library_index(session)
        path = index.get(track_id)
    if path is None:
        raise LibraryError("Трек не найден", status_code=404)
    resolved = path.resolve()
    if not resolved.is_file() or not resolved.is_relative_to(root):
        raise LibraryError("Трек не найден", status_code=404)
    return _to_track(track_id, resolved), resolved
