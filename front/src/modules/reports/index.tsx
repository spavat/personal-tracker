import "../../App.css";
import { Outlet } from "@tanstack/react-router";

import "./module.css";
import Submenu from "../../components/layout/Submenu";

const links = [
	{
		link: "/reports/data",
		label: "Données",
		partial: true,
	},
	{
		link: "/reports/wrapped",
		label: "Wrapped",
		partial: true,
	},
];

export default function AppReports() {
	return (
		<>
			<Submenu links={links} />
			<div className="module reports">
				<Outlet />
			</div>
		</>
	);
}
