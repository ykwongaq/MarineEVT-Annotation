import { apiClient } from "./ApiClient";
import type { ApiError, ApiRequestHandle } from "../types/api";
import type Data from "../types/Data";

export interface SaveDataRequest {
	dimension: string;
	subdimension: string;
	id: number;
	data: Data;
}

export interface SaveDataCallbacks {
	onLoading?: () => void;
	onError?: (error: ApiError) => void;
	onComplete?: () => void;
}

/**
 * Saves updated data content, replacing the original entry in data.json on the backend.
 *
 * The payload contains the (dimension, subdimension, id) key and the full Data
 * object. This is intended to be called when the user edits and saves a dataset entry.
 */
export function saveData(
	request: SaveDataRequest,
	callbacks: SaveDataCallbacks,
): ApiRequestHandle {
	callbacks.onLoading?.();

	return apiClient.request<{ status: string }>("/dataset/save_data", {
		method: "POST",
		body: request as unknown as Record<string, unknown>,
		onError: callbacks.onError,
		onComplete: () => {
			callbacks.onComplete?.();
		},
	});
}
