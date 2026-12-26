import wave
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from potyk_mu_api.config import settings
from potyk_mu_api.library import invalidate_library_cache
from potyk_mu_api.main import app


def _write_wav(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "w") as wav_file:
        wav_file.setnchannels(1)
        wav_file.setsampwidth(2)
        wav_file.setframerate(8000)
        wav_file.writeframes(b"\x00\x00" * 800)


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
