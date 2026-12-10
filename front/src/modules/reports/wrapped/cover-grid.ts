import { POST_HEIGHT, POST_WIDTH } from "./WrappedPost.utils";

// the room left for the grid in the post (its padding and header taken out), and between the covers
export const GRID_WIDTH = POST_WIDTH - 2 * 90;
export const GRID_HEIGHT = POST_HEIGHT - 2 * 80 - 140;
export const GAP = 16;
// a book cover or a show poster: 2:3
export const COVER_RATIO = 1.5;

// the fewest columns that fit all the covers in the grid: the biggest covers (ratio = height / width)
export function coverWidth(count: number, ratio = COVER_RATIO, height = GRID_HEIGHT) {
	for (let columns = 1; columns <= count; columns++) {
		const width = (GRID_WIDTH - (columns - 1) * GAP) / columns;
		const rows = Math.ceil(count / columns);
		if (rows * width * ratio + (rows - 1) * GAP <= height) {
			return Math.floor(width);
		}
	}
	return Math.floor(Math.min(GRID_WIDTH, height / ratio));
}
