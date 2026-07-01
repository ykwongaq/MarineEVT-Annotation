import json
import os
import tempfile
from typing import Dict, Iterator, List, Optional

from filelock import FileLock

from .data import Data


class SubDataset:
    """A single (dimension, subdimension) unit.

    Owns exactly one ``multi_turn_data_ver2.json`` together with its sibling
    ``videos/`` and ``annotations/`` folders.  Data items are keyed by the ``id``
    field carried in the JSON (unique within this sub-dimension).
    """

    def __init__(self, folder: str, dimension: str, subdimension: str):
        self.folder = folder
        self.dimension = dimension
        self.subdimension = subdimension

        self.source_path = os.path.join(folder, "multi_turn_data_ver2.json")
        with open(self.source_path, "r") as f:
            raw = json.load(f)

        self.data: Dict[int, Data] = {}
        for idx, item in enumerate(raw["data"]):
            key = item.get("id", idx)
            self.data[key] = Data(item, key)

    def get_data(self, id: int) -> Data:
        return self.data[id]

    def _annotation_path(self, video_id: str) -> str:
        return os.path.join(self.folder, "annotations", f"{video_id}.json")

    def _lock_path(self, annotation_path: str) -> str:
        return annotation_path + ".lock"

    def load_annotation(self, video_id: str) -> Dict:
        """Load annotation for a specific video from this sub-dimension's
        annotations folder.

        Uses file locking to ensure we never read a partially-written file.
        """
        annotation_path = self._annotation_path(video_id)
        lock_path = self._lock_path(annotation_path)

        lock = FileLock(lock_path, timeout=10)
        with lock:
            if os.path.exists(annotation_path):
                with open(annotation_path, "r") as f:
                    return json.load(f)
        return {}

    def save_annotation(
        self,
        video_id: str,
        is_answer_correct: Optional[bool],
        has_hallucination: Optional[bool],
        turn_annotations: List[Dict],
    ) -> None:
        """Save annotation atomically with file locking.

        - FileLock serializes concurrent access to the same video's annotation.
        - Atomic write (temp file + os.replace) ensures readers never see partial data.
        """
        annotations_dir = os.path.join(self.folder, "annotations")
        os.makedirs(annotations_dir, exist_ok=True)
        annotation_path = self._annotation_path(video_id)
        lock_path = self._lock_path(annotation_path)

        turns_dict = {}
        for ta in turn_annotations:
            turn_id = ta["turn_id"]
            turns_dict[str(turn_id)] = {"is_turn_correct": ta.get("is_action_correct")}

        annotation_data = {
            "is_answer_correct": is_answer_correct,
            "has_hallucination": has_hallucination,
            "turns": turns_dict,
        }

        lock = FileLock(lock_path, timeout=10)
        with lock:
            # Atomic write: write to temp file in the same directory, then rename
            dir_name = os.path.dirname(annotation_path)
            fd, temp_path = tempfile.mkstemp(dir=dir_name, suffix=".tmp")
            try:
                with os.fdopen(fd, "w") as f:
                    json.dump(annotation_data, f, indent=4)
                os.replace(temp_path, annotation_path)
            except Exception:
                # Clean up temp file on failure
                if os.path.exists(temp_path):
                    os.remove(temp_path)
                raise

    def save_data(self, new_data: Data) -> None:
        """Update an item in memory and persist this sub-dimension back to disk.

        Edits are written to ``data.json`` alongside the pristine source file so
        the original ``multi_turn_data_ver2.json`` stays untouched.
        """
        self.data[new_data.id] = new_data

        json_path = os.path.join(self.folder, "data.json")
        with open(json_path, "w") as f:
            json.dump(
                {"data": [data.to_data_dict() for data in self.data.values()]},
                f,
                indent=4,
            )


class Dataset:
    """Root collection of sub-datasets, indexed ``[dimension][subdimension]``."""

    def __init__(self, root_folder: str):
        self.root_folder = root_folder
        self.subdatasets: Dict[str, Dict[str, SubDataset]] = {}

        for dimension in sorted(os.listdir(root_folder)):
            dim_path = os.path.join(root_folder, dimension)
            if not os.path.isdir(dim_path):
                continue

            for subdimension in sorted(os.listdir(dim_path)):
                sub_path = os.path.join(dim_path, subdimension)
                source_path = os.path.join(sub_path, "multi_turn_data_ver2.json")
                if not os.path.isfile(source_path):
                    continue

                self.subdatasets.setdefault(dimension, {})[subdimension] = SubDataset(
                    sub_path, dimension, subdimension
                )

    def get_subdataset(self, dimension: str, subdimension: str) -> SubDataset:
        return self.subdatasets[dimension][subdimension]

    def get_data(self, dimension: str, subdimension: str, id: int) -> Data:
        return self.get_subdataset(dimension, subdimension).get_data(id)

    def iter_subdatasets(self) -> Iterator[SubDataset]:
        for subdimensions in self.subdatasets.values():
            for sub in subdimensions.values():
                yield sub

    def load_annotation(
        self, dimension: str, subdimension: str, video_id: str
    ) -> Dict:
        return self.get_subdataset(dimension, subdimension).load_annotation(video_id)

    def save_annotation(
        self,
        dimension: str,
        subdimension: str,
        video_id: str,
        is_answer_correct: Optional[bool],
        has_hallucination: Optional[bool],
        turn_annotations: List[Dict],
    ) -> None:
        self.get_subdataset(dimension, subdimension).save_annotation(
            video_id, is_answer_correct, has_hallucination, turn_annotations
        )

    def save_data(
        self, dimension: str, subdimension: str, new_data: Data
    ) -> None:
        self.get_subdataset(dimension, subdimension).save_data(new_data)
