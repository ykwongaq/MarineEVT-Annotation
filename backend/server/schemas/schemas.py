from typing import List, Optional

from pydantic import BaseModel


class MenuItem(BaseModel):
    id: int
    dimension: str
    subdimension: str
    image_url: str
    video_id: str


class DatasetMenuResponse(BaseModel):
    menu_list: List[MenuItem]


class DataRequest(BaseModel):
    dimension: str
    subdimension: str
    id: int


class DataResponse(BaseModel):
    data: dict


class TurnAnnotation(BaseModel):
    turn_id: int
    is_action_correct: Optional[bool] = None


class SaveAnnotationRequest(BaseModel):
    dimension: str
    subdimension: str
    video_id: str
    is_answer_correct: Optional[bool] = None
    has_hallucination: Optional[bool] = None
    turn_annotations: List[TurnAnnotation]


class SaveDataRequest(BaseModel):
    dimension: str
    subdimension: str
    id: int
    data: dict
