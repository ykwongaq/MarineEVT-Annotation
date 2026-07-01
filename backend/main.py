import asyncio
import json
import os
from typing import Any, Dict, List, Optional

import numpy as np
from fastapi import (
    BackgroundTasks,
    FastAPI,
    File,
    Form,
    HTTPException,
    Response,
    UploadFile,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image
from server.data.data import Data
from server.schemas.schemas import (
    DataResponse,
    DatasetMenuResponse,
    SaveAnnotationRequest,
    SaveDataRequest,
)
from server.server import Server

# Per-video asyncio locks to avoid thundering-herd on the same file.
# These are in-memory only (per-process); filelock in dataset.py handles
# cross-process / cross-thread safety.
_video_locks: Dict[str, asyncio.Lock] = {}
_video_locks_lock = asyncio.Lock()


async def _get_video_lock(video_id: str) -> asyncio.Lock:
    async with _video_locks_lock:
        if video_id not in _video_locks:
            _video_locks[video_id] = asyncio.Lock()
        return _video_locks[video_id]


# Get the directory where this script is located
_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
config_path = os.path.join(_SCRIPT_DIR, "config.json")

app = FastAPI(title="MarineEVT")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for local development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

with open(config_path, "r") as f:
    config = json.load(f)

_dataset_path = os.path.join(_SCRIPT_DIR, config["dataset_path"])
app.mount("/dataset/files", StaticFiles(directory=_dataset_path), name="dataset_files")

_server = Server(config, base_url="/dataset/files")


@app.get("/dataset/menu", response_model=DatasetMenuResponse)
async def load_dataset_menu():
    menu_items = _server.get_menu()
    return DatasetMenuResponse(menu_list=menu_items)


@app.get("/dataset/data", response_model=DataResponse)
async def get_data(dimension: str, subdimension: str, id: int):
    try:
        data, resolved_visuals = _server.get_data_with_resolved_visuals(
            dimension, subdimension, id
        )
        data_dict = data.to_data_dict()
        # Inject resolved visual_input URLs without mutating the in-memory Data
        for i, turn_dict in enumerate(data_dict["turns"]):
            turn_dict["visual_input"] = resolved_visuals[i]
        return DataResponse(data=data_dict)
    except KeyError:
        raise HTTPException(
            status_code=404,
            detail="Data not found for the given dimension/subdimension/id",
        )


@app.post("/dataset/save_annotation")
async def save_annotation(request: SaveAnnotationRequest):
    # Serialize concurrent saves for the *same* video within this process.
    # video_id is only unique within a sub-dimension, so key the lock on the
    # (dimension, subdimension, video_id) triple.
    lock_key = f"{request.dimension}/{request.subdimension}/{request.video_id}"
    lock = await _get_video_lock(lock_key)
    async with lock:
        # Run blocking file I/O in a thread pool so the event loop stays responsive
        loop = asyncio.get_running_loop()
        await loop.run_in_executor(
            None,
            _server.save_annotation,
            request.dimension,
            request.subdimension,
            request.video_id,
            request.is_answer_correct,
            request.has_hallucination,
            [
                {"turn_id": ta.turn_id, "is_action_correct": ta.is_action_correct}
                for ta in request.turn_annotations
            ],
        )
    return {"status": "ok"}


@app.post("/dataset/save_data")
async def save_data(request: SaveDataRequest):
    """Save updated data content, replacing the original entry in data.json."""
    new_data = Data(request.data, request.id)
    loop = asyncio.get_running_loop()
    await loop.run_in_executor(
        None, _server.save_data, request.dimension, request.subdimension, new_data
    )
    return {"status": "ok"}


@app.get("/dataset/download_data")
async def download_data(dimension: str, subdimension: str):
    """Download the edited data.json for a specific sub-dimension."""
    json_path = os.path.join(_dataset_path, dimension, subdimension, "data.json")
    if not os.path.exists(json_path):
        raise HTTPException(status_code=404, detail="data.json not found")
    return FileResponse(
        json_path,
        media_type="application/json",
        filename="data.json",
        headers={"Content-Disposition": 'attachment; filename="data.json"'},
    )
