import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import SeriesFormComponent from "../../../components/series/SeriesForm";
import { useOptionalSuspenseQuery } from "../../../hooks/use-optional-suspense-query";
import { allWorksQuery, saveSeries, seriesDetailsQuery, seriesListQuery } from "../api";

const LABELS = { one: "Œuvre", add: "Ajouter une œuvre", none: "Aucune œuvre", icon: "fa-solid fa-book-open" };

// A comic series: its works and sub-series (components/series/SeriesForm)
export default function SeriesForm({ seriesId, returnTo }: { seriesId?: string; returnTo: string }) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const series = useOptionalSuspenseQuery(seriesId ? seriesDetailsQuery(seriesId) : undefined);
	const { data: allWorks = [] } = useQuery(allWorksQuery());
	const { data: allSeries = [] } = useQuery(seriesListQuery());

	const saveMutation = useMutation({
		mutationFn: saveSeries,
		onSuccess: ({ id }) => {
			queryClient.invalidateQueries({ queryKey: ["comic"] });
			if (seriesId) {
				closeModal();
			} else {
				navigate({ to: "/comic/series/$seriesId", params: { seriesId: id }, replace: true });
			}
		},
	});

	function closeModal() {
		navigate({ to: returnTo, replace: true, resetScroll: false });
	}

	return (
		<SeriesFormComponent
			seriesId={seriesId}
			defaultValues={{
				title: series?.title ?? "",
				items:
					series?.items.map((item) => ({
						kind: item.kind === "work" ? "member" : "series",
						refId: item.kind === "work" ? item.work.id : item.series.id,
						positionLabel: item.positionLabel ?? "",
					})) ?? [],
			}}
			members={allWorks.map((work) => ({ id: work.id, name: work.title }))}
			allSeries={allSeries}
			labels={LABELS}
			onSave={({ title, items }) =>
				saveMutation.mutate({
					id: seriesId,
					series: {
						title,
						items: items.map(({ kind, refId, positionLabel }) =>
							kind === "member"
								? { kind: "work", workId: refId, positionLabel }
								: { kind: "series", seriesId: refId, positionLabel },
						),
					},
				})
			}
			mutation={saveMutation}
			onClose={closeModal}
		/>
	);
}
