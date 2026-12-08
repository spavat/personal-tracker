import "../../App.css";
import "./module.css";
import { Outlet } from "@tanstack/react-router";
import { useState } from "react";
import { useHotkeys } from "react-hotkeys-hook";

import Submenu from "../../components/layout/Submenu";
import SearchModal from "../../components/modal/SearchModal";
import { getWorks } from "./api";
import { linkItem, renderResultItem } from "./search-fn";

const links = [
	{
		link: "/comic/history",
		label: "Historique",
		partial: true,
	},
	{
		link: "/comic/list",
		label: "Liste",
	},
	{
		link: "/comic/series",
		label: "Séries",
	},
];

export default function AppComic() {
	const [isSearchModalOpen, setSearchModalOpen] = useState<boolean>(false);

	useHotkeys("ctrl+shift+f", () => setSearchModalOpen(true), { preventDefault: true });

	return (
		<>
			<Submenu links={links} />

			<div className="module comic">
				<Outlet />

				<SearchModal
					isOpen={isSearchModalOpen}
					onClose={() => setSearchModalOpen(false)}
					queryKey={["comic", "search"]}
					queryFn={(search: string) => getWorks({ search })}
					renderItem={renderResultItem}
					linkItem={linkItem}
				/>
			</div>
		</>
	);
}
