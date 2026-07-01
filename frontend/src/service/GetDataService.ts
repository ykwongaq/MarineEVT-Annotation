import { apiClient } from "./ApiClient";
import type { ApiError, ApiRequestHandle } from "../types/api";
import type Data from "../types/Data";

interface DatasetDataResponse {
	data: Data;
}

export interface GetDataCallbacks {
	onLoading?: () => void;
	onError?: (error: ApiError) => void;
	onComplete?: (data: Data) => void;
}

/**
 * Fetches a single data entry by its (dimension, subdimension, id) key.
 *
 * The server returns the full data object wrapped in a `data` field,
 * containing fields such as question, answer, video_id, turns, etc.
 */
export function getData(
	dimension: string,
	subdimension: string,
	id: number,
	callbacks: GetDataCallbacks,
): ApiRequestHandle {
	callbacks.onLoading?.();

	const query = new URLSearchParams({
		dimension,
		subdimension,
		id: String(id),
	});

	return apiClient.request<DatasetDataResponse>(
		`/dataset/data?${query.toString()}`,
		{
			method: "GET",
			onError: callbacks.onError,
			onComplete: (response) => {
				callbacks.onComplete?.(response.data);
			},
		},
	);
}
