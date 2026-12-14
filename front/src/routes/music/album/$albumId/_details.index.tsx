import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/music/album/$albumId/_details/")({
	component: () => null,
});
