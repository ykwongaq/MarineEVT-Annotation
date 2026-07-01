import { apiClient } from "./ApiClient";
import type { MenuItem } from "../types/MenuItem";
import type { ApiError, ApiRequestHandle } from "../types/api";

interface DatasetMenuResponse {
	menu_list: MenuItem[];
}

export interface GetMenuCallbacks {
	onLoading?: () => void;
	onError?: (error: ApiError) => void;
	onComplete?: (menuList: MenuItem[]) => void;
}

/**
 * Fetches the dataset menu from the backend.
 *
 * The server returns a list of menu items, each containing:
 *  - id: numeric identifier
 *  - video_id: string identifier for the video
 *  - image_url: URL to the first frame image
 */
export function getMenu(callbacks: GetMenuCallbacks): ApiRequestHandle {
	callbacks.onLoading?.();

	return apiClient.request<DatasetMenuResponse>("/dataset/menu", {
		method: "GET",
		onError: callbacks.onError,
		onComplete: (response) => {
			// Sort the menu list by the id
			response.menu_list.sort((a, b) => a.id - b.id);
			callbacks.onComplete?.(response.menu_list);
		},
	});
}
