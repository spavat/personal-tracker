import "../../App.css";
import { Outlet } from "@tanstack/react-router";

import "./module.css";
import Submenu from "../../components/layout/Submenu";

const links = [
	{
		link: "/reading-book/history",
		label: "Historique",
		partial: true,
	},
	{
		link: "/reading-book/list",
		label: "Liste",
	},
	{
		link: "/reading-book/series",
		label: "Séries",
	},
];

export default function AppReadingBook() {
	return (
		<>
			<Submenu links={links} />

			<div className="module reading-book">
				<Outlet />
			</div>
		</>
	);
}
