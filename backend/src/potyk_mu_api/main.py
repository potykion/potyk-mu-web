from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import APIRouter, Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from potyk_mu_api.auth import CurrentUser, auth_router, bootstrap_admin_user, get_current_user
from potyk_mu_api.config import settings
from potyk_mu_api.db import get_db, run_migrations
from potyk_mu_api.items import (
    ItemCreateData,
    ItemError,
    ItemUpdateData,
    create_item,
    delete_item,
    get_item,
    list_items,
    update_item,
)
from potyk_mu_api.library import (
    LibraryError,
    get_track_file,
    pick_random_track,
    read_settings,
    save_settings,
)
from potyk_mu_api.schemas import (
    AppSettings,
    AppSettingsUpdate,
    Item,
    ItemCreate,
    ItemsResponse,
    ItemUpdate,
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


@api.get("/api/items", response_model=ItemsResponse, operation_id="list_items")
def get_items(
    db: Annotated[Session, Depends(get_db)],
    user: CurrentUser,
) -> ItemsResponse:
    items = list_items(db, user_id=user.id)
    return ItemsResponse(items=items, total=len(items))


@api.post("/api/items", response_model=Item, operation_id="create_item")
def post_item(
    payload: ItemCreate,
    db: Annotated[Session, Depends(get_db)],
    user: CurrentUser,
) -> Item:
    try:
        return create_item(
            session=db,
            user_id=user.id,
            data=ItemCreateData(title=payload.title, notes=payload.notes),
        )
    except ItemError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


@api.get("/api/items/{item_id}", response_model=Item, operation_id="get_item")
def get_item_detail(
    item_id: int,
    db: Annotated[Session, Depends(get_db)],
    user: CurrentUser,
) -> Item:
    try:
        return get_item(db, item_id=item_id, user_id=user.id)
    except ItemError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


@api.patch("/api/items/{item_id}", response_model=Item, operation_id="update_item")
def patch_item(
    item_id: int,
    payload: ItemUpdate,
    db: Annotated[Session, Depends(get_db)],
    user: CurrentUser,
) -> Item:
    try:
        return update_item(
            session=db,
            item_id=item_id,
            user_id=user.id,
            data=ItemUpdateData(
                title=payload.title,
                notes=payload.notes,
                update_notes="notes" in payload.model_fields_set,
            ),
        )
    except ItemError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


@api.delete("/api/items/{item_id}", status_code=204, operation_id="delete_item")
def remove_item(
    item_id: int,
    db: Annotated[Session, Depends(get_db)],
    user: CurrentUser,
) -> None:
    try:
        delete_item(session=db, item_id=item_id, user_id=user.id)
    except ItemError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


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


app.include_router(api)


def run() -> None:
    import uvicorn

    uvicorn.run("potyk_mu_api.main:app", host="127.0.0.1", port=8000, reload=True)


if __name__ == "__main__":
    run()
