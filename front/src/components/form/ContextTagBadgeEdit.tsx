import BadgeEdit, { type BadgeEditProps } from "./BadgeEdit";

export default function ContextTagBadgeEdit(
	props: Omit<BadgeEditProps, "icon" | "className" | "color" | "backgroundColor">,
) {
	return <BadgeEdit icon="fa-solid fa-tag" className="badge-edit badge-context-tag" {...props} />;
}
