import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useOptimistic, useTransition } from "react";

import { PendingContent } from "../../../components/status/PendingContent";
import { useStoredValue } from "../../../hooks/stored-value";
import { artistDetailsQuery } from "../../show/api";
import ArtistPerformanceTable from "../../show/components/ArtistPerformanceTable";
import { CREATIVE_CATEGORY_LABELS } from "../../show/constants";
import { GROUP_BY_SPECTACLE_KEY } from "../constants";

// The entity's performances, as on its show artist page, its roles in the spectacles' cast models and its
// creative credits
export default function ShowSection({ entityId }: { entityId: string }) {
	const [groupBySpectacle, setGroupBySpectacle] = useStoredValue(GROUP_BY_SPECTACLE_KEY, false);
	const [isPending, startTransition] = useTransition();
	const [optimisticGroupBySpectacle, setOptimisticGroupBySpectacle] = useOptimistic(groupBySpectacle);
	function changeGroupBySpectacle(e: React.ChangeEvent<HTMLInputElement>) {
		// transition: keep the current performances displayed while the new grouping loads
		const checked = e.target.checked;
		startTransition(() => {
			setOptimisticGroupBySpectacle(checked);
			setGroupBySpectacle(checked);
		});
	}

	const { data: artist } = useSuspenseQuery(artistDetailsQuery(entityId, groupBySpectacle));

	// one line per spectacle, its functions joined (the credits come sorted by spectacle, then category)
	const creativeLines = new Map<string, { spectacle: { id: string; name: string }; functions: string[] }>();
	for (const creative of artist.creatives) {
		const line = creativeLines.get(creative.spectacle.id) ?? { spectacle: creative.spectacle, functions: [] };
		line.functions.push(creative.label ?? CREATIVE_CATEGORY_LABELS[creative.category]);
		creativeLines.set(creative.spectacle.id, line);
	}

	return (
		<section className="shows">
			<h2>🎭 Spectacles</h2>
			{artist.stats.nbPerformances > 0 && (
				<>
					<h3>
						Représentations
						<label>
							<input
								type="checkbox"
								checked={optimisticGroupBySpectacle}
								onChange={changeGroupBySpectacle}
							/>{" "}
							Grouper par spectacle
						</label>
					</h3>
					<PendingContent isPending={isPending}>
						<ArtistPerformanceTable groups={artist.groups} groupBySpectacle={groupBySpectacle} />
					</PendingContent>
				</>
			)}
			{artist.models.length > 0 && (
				<>
					<h3>Modèles</h3>
					<table className="list alternate responsive">
						<thead>
							<tr>
								<th className="cell-text">Spectacle</th>
								<th className="cell-text">Modèle</th>
								<th className="cell-text">Rôle</th>
							</tr>
						</thead>
						<tbody>
							{artist.models.map((model) => (
								<tr key={model.id}>
									<td className="cell-text" data-label="Spectacle">
										<Link
											to="/shows/spectacles/$spectacleId"
											params={{ spectacleId: model.spectacle.id }}
											viewTransition
										>
											{model.spectacle.name}
										</Link>
									</td>
									<td className="cell-text" data-label="Modèle">
										{model.model}
									</td>
									<td className="cell-text" data-label="Rôle">
										{model.role}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</>
			)}
			{artist.creatives.length > 0 && (
				<>
					<h3>Création</h3>
					<table className="list alternate responsive creatives">
						<thead>
							<tr>
								<th className="cell-text">Spectacle</th>
								<th className="cell-text">Fonctions</th>
							</tr>
						</thead>
						<tbody>
							{[...creativeLines.values()].map(({ spectacle, functions }) => (
								<tr key={spectacle.id}>
									<td className="cell-text" data-label="Spectacle">
										<Link
											to="/shows/spectacles/$spectacleId"
											params={{ spectacleId: spectacle.id }}
											viewTransition
										>
											{spectacle.name}
										</Link>
									</td>
									<td className="cell-text" data-label="Fonctions">
										{functions.join(", ")}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</>
			)}
		</section>
	);
}
