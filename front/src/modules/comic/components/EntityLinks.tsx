import { type Credit, creditName } from "@personal-tracker/shared/book";
import { Link } from "@tanstack/react-router";

// the credited names, each a link to its entity's page in the directory
export default function EntityLinks({ credits }: { credits: Credit[] }) {
	return credits.map((credit, i) => (
		<span key={credit.entityId}>
			{i > 0 && ", "}
			<Link to="/entities/$entityId" params={{ entityId: credit.entityId }}>
				{creditName(credit)}
			</Link>
		</span>
	));
}
