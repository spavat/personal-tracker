import Badge from "../../../components/display/Badge";

// Program tag not applied to an episode
export default function IgnoredTagBadge({ name }: { name: string }) {
	return <Badge icon="fa-solid fa-ban" name={name} className="badge-ignored-tag" title="Tag du programme ignoré" />;
}
