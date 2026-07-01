import os
from typing import Dict, List, Optional, Tuple

from .data import Data, Dataset
from .utils.path import resolve_path


class Server:

    def __init__(self, config: Dict, base_url: str):
        self.config = config
        self.base_url = base_url

        json_path = resolve_path(self.config["dataset_path"])

        print(f"json_path: {json_path}")

        self.dataset: Dataset = Dataset(json_path)

    def _video_base(self, data: Data) -> str:
        """Root URL for a data item's frames:
        ``<base_url>/<dimension>/<subdimension>/videos/<video_id>``."""
        return os.path.join(
            self.base_url,
            data.dimension,
            data.subdimension,
            "videos",
            data.video_id,
        )

    def get_menu(self) -> List[Dict]:

        result_list = []
        for sub in self.dataset.iter_subdatasets():
            for data in sub.data.values():
                first_turn = data.get_turn(1)
                first_image_path = first_turn.visual_input[0]
                first_image_url = os.path.join(
                    self._video_base(data), first_image_path
                )
                result = {
                    "id": data.id,
                    "dimension": data.dimension,
                    "subdimension": data.subdimension,
                    "image_url": first_image_url,
                    "video_id": data.video_id,
                }
                result_list.append(result)

        return result_list

    def _resolve_visual_input(self, data: Data) -> List[List[str]]:
        """Return resolved visual_input paths for all turns without mutating
        the in-memory Data object.  Each path is prefixed with the base URL
        so the frontend can fetch frames directly."""
        video_base = self._video_base(data)
        return [
            [os.path.join(video_base, path) for path in turn.visual_input]
            for turn in data.turns
        ]

    def _restore_visual_input(self, data: Data) -> None:
        """Strip the base URL prefix from visual_input paths so they are
        stored as relative paths (e.g. frames/frame_000000.jpg)."""
        prefix = self._video_base(data) + "/"
        for turn in data.turns:
            restored: List[str] = []
            for path in turn.visual_input:
                if path.startswith(prefix):
                    restored.append(path[len(prefix) :])
                else:
                    restored.append(path)
            turn.visual_input = restored

    def get_data(self, dimension: str, subdimension: str, id: int) -> Data:
        data: Data = self.dataset.get_data(dimension, subdimension, id)

        # Load annotation for this specific video on demand
        annotation = self.dataset.load_annotation(
            dimension, subdimension, data.video_id
        )
        data.apply_annotation(annotation)

        return data

    def get_data_with_resolved_visuals(
        self, dimension: str, subdimension: str, id: int
    ) -> Tuple[Data, List[List[str]]]:
        """Return the Data object plus resolved visual_input URLs so the
        frontend receives full paths without the in-memory dataset being
        mutated."""
        data = self.get_data(dimension, subdimension, id)
        resolved = self._resolve_visual_input(data)
        return data, resolved

    def save_annotation(
        self,
        dimension: str,
        subdimension: str,
        video_id: str,
        is_answer_correct: Optional[bool],
        has_hallucination: Optional[bool],
        turn_annotations: List[Dict],
    ) -> None:
        self.dataset.save_annotation(
            dimension,
            subdimension,
            video_id,
            is_answer_correct,
            has_hallucination,
            turn_annotations,
        )

    def save_data(self, dimension: str, subdimension: str, data: Data) -> None:
        # Strip base URL prefix so visual_input paths remain relative
        self._restore_visual_input(data)
        self.dataset.save_data(dimension, subdimension, data)
