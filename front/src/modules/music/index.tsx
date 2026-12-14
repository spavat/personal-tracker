import type { MusicAlbum } from "@personal-tracker/shared/music";

import { Outlet, useLocation, useNavigate } from "@tanstack/react-router";

import "../../App.css";
import "./module.css";

import { useState } from "react";
import { useHotkeys } from "react-hotkeys-hook";

import Submenu from "../../components/layout/Submenu";
import SearchModal from "../../components/modal/SearchModal";
import { useIsOwner } from "../../hooks/use-is-owner";
import { searchAlbums } from "./api";
import { linkItem, renderResultItem } from "./search-fn";

const links = [
	{
		link: "/music/history",
		label: "Historique",
		partial: true,
	},
	{
		link: "/music/list",
		label: "Liste",
		partial: true,
	},
	{
		link: "/music/stats",
		label: "Statistiques",
		partial: true,
	},
	{
		link: "/music/genres",
		label: "Genres",
		partial: true,
		ownerOnly: true,
	},
];

// the pages whose add modal takes an album to listen again (`albumId`)
const PAGES_WITH_ADD = /^\/music\/((list|history)\/\d{4}-\d{2}|stats\/\d{4})$/;

export default function AppMusic() {
	const navigate = useNavigate();
	const location = useLocation();
	const isOwner = useIsOwner();
	const [isSearchModalOpen, setSearchModalOpen] = useState<boolean>(false);

	useHotkeys(
		"ctrl+shift+n",
		(e) => {
			e.preventDefault();
			navigate({
				to: `${location.pathname}/add`,
				search: { returnTo: location.pathname },
				replace: true,
				resetScroll: false,
			});
		},
		{ enabled: isOwner },
	);
	useHotkeys("ctrl+shift+f", () => setSearchModalOpen(true), { preventDefault: true });

	// over the current page when it has an add modal, else over the album's page
	function addListening(album: MusicAlbum) {
		if (!PAGES_WITH_ADD.test(location.pathname)) {
			navigate({
				to: "/music/album/$albumId/add",
				params: { albumId: album.id },
				search: { returnTo: `/music/album/${album.id}` },
				mask: { to: "/music/album/$albumId", params: { albumId: album.id } },
			});
			return;
		}
		navigate({
			to: `${location.pathname}/add`,
			search: { returnTo: location.pathname, albumId: album.id },
			replace: true,
			resetScroll: false,
			mask: {
				to: location.pathname,
			},
		});
	}

	return (
		<>
			<Submenu links={links.filter((link) => isOwner || !link.ownerOnly)} />
			<div className="module music">
				<Outlet />
				<SearchModal
					isOpen={isSearchModalOpen}
					onClose={() => setSearchModalOpen(false)}
					queryKey={["music", "albums", "search"]}
					queryFn={searchAlbums}
					renderItem={renderResultItem}
					linkItem={linkItem}
					actions={
						isOwner
							? [{ label: "Nouvelle écoute", icon: "fa-solid fa-headphones", onClick: addListening }]
							: undefined
					}
				/>
			</div>
		</>
	);
}
