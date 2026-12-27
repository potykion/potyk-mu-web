from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from potyk_mu_api.auth import auth_router, bootstrap_admin_user, get_current_user
from potyk_mu_api.config import settings
from potyk_mu_api.db import get_db, run_migrations
from potyk_mu_api.library import (
    LibraryError,
    delete_track,
    get_track_cover,
    get_track_file,
    pick_random_track,
    read_settings,
    save_settings,
)
from potyk_mu_api.schemas import (
    AppSettings,
    AppSettingsUpdate,
    Track,
)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    run_migrations()
    bootstrap_admin_user()
    yield


app = FastAPI(title="Potyk Mu API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)

# Все бизнес-роуты требуют Bearer JWT (кроме /api/health и /api/auth/login).
api = APIRouter(dependencies=[Depends(get_current_user)])


@app.get("/api/health", operation_id="health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@api.get("/api/settings", response_model=AppSettings, operation_id="get_settings")
def get_app_settings(db: Annotated[Session, Depends(get_db)]) -> AppSettings:
    return read_settings(db)


@api.put("/api/settings", response_model=AppSettings, operation_id="update_settings")
def put_app_settings(
    payload: AppSettingsUpdate,
    db: Annotated[Session, Depends(get_db)],
) -> AppSettings:
    try:
        return save_settings(db, music_dir=payload.music_dir)
    except LibraryError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


@api.get("/api/player/random", response_model=Track, operation_id="random_track")
def get_random_track(db: Annotated[Session, Depends(get_db)]) -> Track:
    try:
        return pick_random_track(db)
    except LibraryError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


@api.get("/api/player/tracks/{track_id}/audio", operation_id="stream_track")
def stream_track(
    track_id: str,
    db: Annotated[Session, Depends(get_db)],
) -> FileResponse:
    try:
        track, path = get_track_file(db, track_id=track_id)
    except LibraryError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    return FileResponse(
        path,
        media_type=track.media_type,
        filename=path.name,
        content_disposition_type="inline",
    )


@api.get(
    "/api/player/tracks/{track_id}/cover",
    operation_id="track_cover",
    response_class=Response,
    responses={200: {"content": {"image/*": {}}}},
)
def track_cover(
    track_id: str,
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    try:
        data, media_type = get_track_cover(db, track_id=track_id)
    except LibraryError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    return Response(content=data, media_type=media_type)


@api.delete(
    "/api/player/tracks/{track_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    operation_id="delete_track",
)
def delete_track_endpoint(
    track_id: str,
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    try:
        delete_track(db, track_id=track_id)
    except LibraryError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)


app.include_router(api)


def run() -> None:
    import uvicorn

    uvicorn.run("potyk_mu_api.main:app", host="127.0.0.1", port=8000, reload=True)


if __name__ == "__main__":
    run()
