import "../../App.css";
import { Outlet } from "@tanstack/react-router";

import "./module.css";
import Submenu from "../../components/layout/Submenu";
import { useIsOwner } from "../../hooks/use-is-owner";

const links = [
	{
		link: "/reports/data",
		label: "Données",
		partial: true,
		ownerOnly: true,
	},
	{
		link: "/reports/wrapped",
		label: "Wrapped",
		partial: true,
	},
];

export default function AppReports() {
	const isOwner = useIsOwner();

	return (
		<>
			<Submenu links={links.filter((link) => isOwner || !link.ownerOnly)} />
			<div className="module reports">
				<Outlet />
			</div>
		</>
	);
}
