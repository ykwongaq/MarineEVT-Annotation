import { apiClient } from "./ApiClient";
import type { ApiError, ApiRequestHandle } from "../types/api";

export interface DownloadDataCallbacks {
	onLoading?: () => void;
	onError?: (error: ApiError) => void;
	onComplete?: () => void;
}

/**
 * Downloads the edited data.json for a specific (dimension, subdimension)
 * from the backend and triggers a browser file-save dialog.
 *
 * The response is read as a Blob so we can create an object URL and
 * programmatically click a hidden anchor element to start the download.
 */
export function downloadData(
	dimension: string,
	subdimension: string,
	callbacks: DownloadDataCallbacks,
): ApiRequestHandle {
	callbacks.onLoading?.();

	const query = new URLSearchParams({ dimension, subdimension });

	return apiClient.request<Blob>(
		`/dataset/download_data?${query.toString()}`,
		{
		method: "GET",
		responseType: "blob",
		onError: callbacks.onError,
		onComplete: (blob) => {
			const url = URL.createObjectURL(blob);
			const anchor = document.createElement("a");
			anchor.href = url;
			anchor.download = "data.json";
			document.body.appendChild(anchor);
			anchor.click();
			document.body.removeChild(anchor);
			URL.revokeObjectURL(url);
			callbacks.onComplete?.();
		},
	});
}
