import Badge from "./Badge";

type ContextTagBadgeProps = { name: string } & React.HTMLAttributes<HTMLSpanElement>;

export default function ContextTagBadge({ name, className, ...props }: ContextTagBadgeProps) {
	return <Badge icon="fa-solid fa-tag" name={name} className={`badge-context-tag ${className ?? ""}`} {...props} />;
}
