import { domToPng } from "modern-screenshot";

// An Instagram feed post, portrait 4:5
export const POST_WIDTH = 1080;
export const POST_HEIGHT = 1350;

// Downloads a post (drawn at its real size) as a PNG of that size
export async function downloadPost(node: HTMLElement, fileName: string) {
	const dataUrl = await domToPng(node, { width: POST_WIDTH, height: POST_HEIGHT, scale: 1 });
	const link = document.createElement("a");
	link.href = dataUrl;
	link.download = `${fileName}.png`;
	link.click();
}
