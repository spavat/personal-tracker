import Badge from "./Badge";

type TagBadgeProps = { name: string } & React.HTMLAttributes<HTMLSpanElement>;

export default function TagBadge({ name, className, ...props }: TagBadgeProps) {
	return <Badge icon="fa-solid fa-tag" name={name} className={`badge-tag ${className ?? ""}`} {...props} />;
}
