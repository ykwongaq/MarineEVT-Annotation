import { apiClient } from "./ApiClient";
import type { ApiError, ApiRequestHandle } from "../types/api";

export interface TurnAnnotation {
	turn_id: number;
	is_action_correct: boolean | null;
}

export interface SaveAnnotationRequest {
	dimension: string;
	subdimension: string;
	video_id: string;
	is_answer_correct: boolean | null;
	has_hallucination: boolean | null;
	turn_annotations: TurnAnnotation[];
}

export interface SaveAnnotationCallbacks {
	onLoading?: () => void;
	onError?: (error: ApiError) => void;
	onComplete?: () => void;
}

/**
 * Saves annotation data for a single video entry to the backend.
 *
 * The payload contains the video_id, the answer correctness flag, and
 * per-turn action correctness annotations. This is intended to be called
 * in the background when the user navigates away from a video.
 */
export function saveAnnotation(
	request: SaveAnnotationRequest,
	callbacks: SaveAnnotationCallbacks,
): ApiRequestHandle {
	callbacks.onLoading?.();

	return apiClient.request<{ status: string }>(
		"/dataset/save_annotation",
		{
			method: "POST",
			body: request as unknown as Record<string, unknown>,
			onError: callbacks.onError,
			onComplete: () => {
				callbacks.onComplete?.();
			},
		},
	);
}
