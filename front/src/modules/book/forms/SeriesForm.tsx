import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import SeriesFormComponent from "../../../components/series/SeriesForm";
import { useOptionalSuspenseQuery } from "../../../hooks/use-optional-suspense-query";
import { allBooksQuery, saveSeries, seriesDetailsQuery, seriesListQuery } from "../api";

const LABELS = { one: "Livre", add: "Ajouter un livre", none: "Aucun livre", icon: "fa-solid fa-book" };

// A book series: its books and sub-series (components/series/SeriesForm)
export default function SeriesForm({ seriesId, returnTo }: { seriesId?: string; returnTo: string }) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const series = useOptionalSuspenseQuery(seriesId ? seriesDetailsQuery(seriesId) : undefined);
	const { data: allBooks = [] } = useQuery(allBooksQuery());
	const { data: allSeries = [] } = useQuery(seriesListQuery());

	const saveMutation = useMutation({
		mutationFn: saveSeries,
		onSuccess: ({ id }) => {
			queryClient.invalidateQueries({ queryKey: ["reading"] });
			if (seriesId) {
				closeModal();
			} else {
				navigate({ to: "/book/series/$seriesId", params: { seriesId: id }, replace: true });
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
						kind: item.kind === "book" ? "member" : "series",
						refId: item.kind === "book" ? item.book.id : item.series.id,
						positionLabel: item.positionLabel ?? "",
					})) ?? [],
			}}
			members={allBooks.map((book) => ({ id: book.id, name: book.book }))}
			allSeries={allSeries}
			labels={LABELS}
			onSave={({ title, items }) =>
				saveMutation.mutate({
					id: seriesId,
					series: {
						title,
						items: items.map(({ kind, refId, positionLabel }) =>
							kind === "member"
								? { kind: "book", bookId: refId, positionLabel }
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
