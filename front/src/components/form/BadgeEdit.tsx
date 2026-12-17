export type BadgeEditProps = {
	icon: string;
	backgroundColor?: string;
	color?: string;
	className?: string;
	onClickRemove: () => void;
} & React.HTMLAttributes<HTMLSpanElement>;

export default function BadgeEdit({
	icon,
	backgroundColor,
	color,
	className,
	onClickRemove,
	children,
	...props
}: BadgeEditProps) {
	return (
		<span
			className={`badge ${className}`}
			style={{
				backgroundColor: backgroundColor,
				color: color,
			}}
			{...props}
		>
			<i className={icon} />
			&nbsp;{children}
			&nbsp;
			<span onClick={onClickRemove}>✕</span>
		</span>
	);
}
