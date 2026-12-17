import BadgeEdit, { type BadgeEditProps } from "./BadgeEdit";

export default function SubgenreBadgeEdit(
	props: Omit<BadgeEditProps, "icon" | "className" | "color" | "backgroundColor">,
) {
	return <BadgeEdit icon="fa-solid fa-shapes" className="badge-edit badge-subgenre" {...props} />;
}
