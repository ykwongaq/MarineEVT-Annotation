from typing import Dict, List, Optional

from .turn import Turn


class Data:
    """Represents a single data item from the dataset."""

    def __init__(self, data_json: Dict, order_id: int):
        self.order_id = order_id
        self.question: str = data_json.get("question", "")
        self.answer: str = data_json.get("answer", "")
        self.dimension: str = data_json.get("dimension", "")
        self.subdimension: str = data_json.get("subdimension", "")
        self.question_task: str = data_json.get("question_task", "")
        self.question_format: str = data_json.get("question_format", "")
        self.video_id: str = data_json.get("video_id", "")
        self.video_url: str = data_json.get("video_url", "")
        self.video_scene: str = data_json.get("video_scene", "")
        self.id: int = data_json.get("id", -1)
        self.original_video_id: str = data_json.get("original_video_id", "")
        self.explanation: str = data_json.get("explanation", "")
        self.missing_video: bool = data_json.get("missing_video", False)

        self.turns: List[Turn] = []

        for turn_data in data_json.get("turns", []):
            self.turns.append(Turn(turn_data))

        self.is_answer_correct: Optional[bool] = None
        self.has_hallucination: Optional[bool] = None

    def apply_annotation(self, annotation: Dict) -> None:
        """Apply an annotation dict to this data item and its turns."""
        self.is_answer_correct = annotation.get("is_answer_correct", None)
        self.has_hallucination = annotation.get("has_hallucination", None)
        for turn in self.turns:
            turn_id = turn.turn_id
            is_action_correct = (
                annotation.get("turns", {})
                .get(str(turn_id), {})
                .get("is_turn_correct", None)
            )
            turn.is_action_correct = is_action_correct

    def to_data_dict(self) -> Dict:
        """Serialize back to a dictionary matching the original JSON structure."""
        return {
            "order_id": self.order_id,
            "question": self.question,
            "answer": self.answer,
            "dimension": self.dimension,
            "subdimension": self.subdimension,
            "question_task": self.question_task,
            "question_format": self.question_format,
            "video_id": self.video_id,
            "video_url": self.video_url,
            "video_scene": self.video_scene,
            "id": self.id,
            "original_video_id": self.original_video_id,
            "explanation": self.explanation,
            "missing_video": self.missing_video,
            "turns": [turn.to_dict() for turn in self.turns],
            "is_answer_correct": self.is_answer_correct,
            "has_hallucination": self.has_hallucination,
        }

    def get_turn(self, turn_id: int) -> Optional[Turn]:
        """Retrieve a specific turn by its turn_id."""
        for turn in self.turns:
            if turn.turn_id == turn_id:
                return turn
        return None
