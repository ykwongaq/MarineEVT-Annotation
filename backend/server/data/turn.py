from typing import Dict, List, Optional


class Turn:
    def __init__(self, json_data: Dict, is_action_correct: Optional[bool] = None):
        self.id = json_data["id"]
        self.turn_id = json_data["turn_id"]
        self.user_query = json_data["user_query"]
        self.assistant_response = json_data["assistant_response"]
        self.visual_input = json_data.get("visual_input", [])
        self.tool_output = json_data.get("tool_output", [])
        self.is_action_correct = is_action_correct

    def to_dict(self) -> Dict:
        return {
            "id": self.id,
            "turn_id": self.turn_id,
            "user_query": self.user_query,
            "assistant_response": self.assistant_response,
            "visual_input": self.visual_input,
            "is_action_correct": self.is_action_correct,
            "tool_output": self.tool_output,
        }
