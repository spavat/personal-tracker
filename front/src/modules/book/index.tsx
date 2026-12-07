import "../../App.css";
import { Outlet } from "@tanstack/react-router";

import "./module.css";
import Submenu from "../../components/layout/Submenu";

const links = [
	{
		link: "/book/history",
		label: "Historique",
		partial: true,
	},
	{
		link: "/book/list",
		label: "Liste",
	},
	{
		link: "/book/series",
		label: "Séries",
	},
];

export default function AppBook() {
	return (
		<>
			<Submenu links={links} />

			<div className="module book">
				<Outlet />
			</div>
		</>
	);
}
