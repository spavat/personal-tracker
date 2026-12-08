import { siteOf } from "./site-of";

// an outside URL named after its site, with its icon
export default function SiteLink({ url }: { url: string }) {
	const { label, icon } = siteOf(url);
	return (
		<a href={url} target="_blank" rel="noreferrer" title={url} className="site-link">
			{icon && <i className={icon}></i>}
			{label}
		</a>
	);
}
