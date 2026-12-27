import wave
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from mutagen.id3 import APIC, ID3

from potyk_mu_api.config import settings
from potyk_mu_api.library import invalidate_library_cache
from potyk_mu_api.main import app

PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"cover-bytes"


def _write_wav(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "w") as wav_file:
        wav_file.setnchannels(1)
        wav_file.setsampwidth(2)
        wav_file.setframerate(8000)
        wav_file.writeframes(b"\x00\x00" * 800)


def _write_mp3(path: Path, *, cover: bytes | None = None) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    # Несколько валидных MPEG-1 Layer III кадров (128 kbps, 44.1 kHz).
    frame = b"\xff\xfb\x90\x00" + b"\x00" * 413
    path.write_bytes(frame * 3)
    if cover is not None:
        tags = ID3()
        tags.add(APIC(encoding=3, mime="image/png", type=3, desc="Cover", data=cover))
        tags.save(path)


@pytest.fixture(autouse=True)
def _reset_library_cache() -> None:
    invalidate_library_cache()


def test_settings_roundtrip(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    music_dir = tmp_path / "music"
    music_dir.mkdir()
    monkeypatch.setattr(settings, "default_music_dir", music_dir)
    client = TestClient(app)

    current = client.get("/api/settings")
    assert current.status_code == 200
    assert Path(current.json()["music_dir"]) == music_dir

    updated = client.put("/api/settings", json={"music_dir": str(music_dir)})
    assert updated.status_code == 200
    assert Path(updated.json()["music_dir"]) == music_dir.resolve()

    missing = client.put("/api/settings", json={"music_dir": str(tmp_path / "nope")})
    assert missing.status_code == 400


def test_random_track_and_stream(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    music_dir = tmp_path / "library"
    track_path = music_dir / "Artist Name" / "Hello Track.wav"
    _write_wav(track_path)
    monkeypatch.setattr(settings, "default_music_dir", music_dir)
    client = TestClient(app)

    saved = client.put("/api/settings", json={"music_dir": str(music_dir)})
    assert saved.status_code == 200

    random_track = client.get("/api/player/random")
    assert random_track.status_code == 200
    body = random_track.json()
    assert body["filename"] == "Hello Track.wav"
    assert body["title"] == "Hello Track"
    assert body["media_type"] == "audio/wav"
    track_id = body["id"]

    audio = client.get(f"/api/player/tracks/{track_id}/audio")
    assert audio.status_code == 200
    assert audio.headers["content-type"].startswith("audio/")
    assert audio.content[:4] == b"RIFF"

    missing = client.get("/api/player/tracks/deadbeef/audio")
    assert missing.status_code == 404


def test_random_track_empty_library(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    music_dir = tmp_path / "empty"
    music_dir.mkdir()
    monkeypatch.setattr(settings, "default_music_dir", music_dir)
    client = TestClient(app)
    response = client.get("/api/player/random")
    assert response.status_code == 404


def test_track_cover_from_embedded_tags(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    music_dir = tmp_path / "library"
    _write_mp3(music_dir / "tagged.mp3", cover=PNG_BYTES)
    monkeypatch.setattr(settings, "default_music_dir", music_dir)
    client = TestClient(app)
    assert client.put("/api/settings", json={"music_dir": str(music_dir)}).status_code == 200

    track_id = client.get("/api/player/random").json()["id"]
    cover = client.get(f"/api/player/tracks/{track_id}/cover")
    assert cover.status_code == 200
    assert cover.headers["content-type"] == "image/png"
    assert cover.content == PNG_BYTES


def test_track_cover_from_folder_and_missing(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    music_dir = tmp_path / "library"
    _write_wav(music_dir / "untagged.wav")
    (music_dir / "cover.png").write_bytes(PNG_BYTES)
    monkeypatch.setattr(settings, "default_music_dir", music_dir)
    client = TestClient(app)
    assert client.put("/api/settings", json={"music_dir": str(music_dir)}).status_code == 200

    track_id = client.get("/api/player/random").json()["id"]
    cover = client.get(f"/api/player/tracks/{track_id}/cover")
    assert cover.status_code == 200
    assert cover.headers["content-type"] == "image/png"
    assert cover.content == PNG_BYTES

    (music_dir / "cover.png").unlink()
    assert client.get(f"/api/player/tracks/{track_id}/cover").status_code == 404
    assert client.get("/api/player/tracks/deadbeef/cover").status_code == 404


def test_delete_track(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    music_dir = tmp_path / "library"
    track_path = music_dir / "Artist Name" / "Remove Me.wav"
    _write_wav(track_path)
    monkeypatch.setattr(settings, "default_music_dir", music_dir)
    client = TestClient(app)
    assert client.put("/api/settings", json={"music_dir": str(music_dir)}).status_code == 200

    track_id = client.get("/api/player/random").json()["id"]

    deleted = client.delete(f"/api/player/tracks/{track_id}")
    assert deleted.status_code == 204
    assert not track_path.exists()
    assert client.get(f"/api/player/tracks/{track_id}/audio").status_code == 404
    assert client.get("/api/player/random").status_code == 404
    assert client.delete(f"/api/player/tracks/{track_id}").status_code == 404
