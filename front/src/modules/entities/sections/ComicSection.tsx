import type { EntityComicRole } from "@personal-tracker/shared/comic";

import { useSuspenseQuery } from "@tanstack/react-query";

import { entityWorksQuery } from "../../comic/api";
import CardWork from "../../comic/components/CardWork";
import { ROLE_LABELS as CONTRIBUTOR_LABELS } from "../../comic/utils";

const ROLE_LABELS: Record<EntityComicRole, string> = {
	...CONTRIBUTOR_LABELS,
	translator: "Traduction",
	publisher: "Éditeur",
};

// The comic works the entity is credited on, one part per role
export default function ComicSection({ entityId }: { entityId: string }) {
	const { data: roles } = useSuspenseQuery(entityWorksQuery(entityId));

	return (
		<section className="comic">
			<h2>💬 BD & Manga</h2>
			{roles.map(({ role, works }) => (
				<div key={role}>
					<h3>{ROLE_LABELS[role]}</h3>
					<div className="grid">
						{works.map((work) => (
							<CardWork key={work.id} work={work} />
						))}
					</div>
				</div>
			))}
		</section>
	);
}
