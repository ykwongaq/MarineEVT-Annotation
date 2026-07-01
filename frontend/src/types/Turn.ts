export default interface Turn {
	id: number;
	turn_id: number;
	user_query: string;
	assistant_response: string;
	visual_input: Array<string>;
	tool_output: string | null;
	is_action_correct: boolean | null;
}
