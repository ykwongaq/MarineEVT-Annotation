import type Turn from "./Turn";

export default interface Data {
	order_id: number;
	question: string;
	answer: string;
	dimension: string;
	subdimension: string;
	question_task: string;
	question_format: string;
	video_id: string;
	video_url: string;
	video_scene: string;
	id: number;
	original_video_id: string;
	explanation: string;
	missing_video: boolean;

	turns: Turn[];
	is_answer_correct: boolean | null;
	has_hallucination: boolean | null;
}
