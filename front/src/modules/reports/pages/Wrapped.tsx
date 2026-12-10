import { useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";

import PeriodSelector from "../../../components/display/PeriodSelector";
import { HeaderPortal } from "../../../components/layout/HeaderPortal";
import PageTitle from "../../../components/layout/PageTitle";
import { WidgetBoundary } from "../../../components/status/WidgetBoundary";
import { useIsOwner } from "../../../hooks/use-is-owner";
import BookWrapped from "../wrapped/BookWrapped";
import BroadcastWrapped from "../wrapped/BroadcastWrapped";
import ComicWrapped from "../wrapped/ComicWrapped";
import GameWrapped from "../wrapped/GameWrapped";
import MusicWrapped from "../wrapped/MusicWrapped";
import ShowWrapped from "../wrapped/ShowWrapped";
import { downloadPost } from "../wrapped/WrappedPost.utils";

export default function Wrapped({ year }: { year: string }) {
	const navigate = useNavigate();
	const isOwner = useIsOwner();
	const postsRef = useRef<HTMLDivElement>(null);
	const [isExporting, setIsExporting] = useState(false);

	// every post on the page, one after the other (the browser may ask once to allow several downloads)
	async function downloadAll() {
		setIsExporting(true);
		try {
			for (const post of postsRef.current!.querySelectorAll<HTMLElement>(".wrapped-post[data-file-name]")) {
				await downloadPost(post, post.dataset.fileName!);
			}
		} finally {
			setIsExporting(false);
		}
	}

	function changeYear(delta: number) {
		navigate({ to: "/reports/wrapped/$year", params: { year: String(Number(year) + delta) } });
	}

	return (
		<>
			<PageTitle title="Wrapped" />
			{isOwner && (
				<HeaderPortal>
					<PeriodSelector
						period={`Année ${year}`}
						goPrevious={() => changeYear(-1)}
						goNext={() => changeYear(1)}
						canGoPrevious={true}
						canGoNext={true}
						type="year"
					/>
				</HeaderPortal>
			)}

			<div ref={postsRef}>
				<h2>Livres</h2>
				<WidgetBoundary>
					<BookWrapped year={year} />
				</WidgetBoundary>

				<h2>Spectacles</h2>
				<WidgetBoundary>
					<ShowWrapped year={year} />
				</WidgetBoundary>

				<h2>Émissions</h2>
				<WidgetBoundary>
					<BroadcastWrapped year={year} />
				</WidgetBoundary>

				<h2>BD & mangas</h2>
				<WidgetBoundary>
					<ComicWrapped year={year} />
				</WidgetBoundary>

				<h2>Musique</h2>
				<WidgetBoundary>
					<MusicWrapped year={year} />
				</WidgetBoundary>

				<h2>Jeux vidéo</h2>
				<WidgetBoundary>
					<GameWrapped year={year} />
				</WidgetBoundary>
			</div>

			{isOwner && (
				<div className="fab-container">
					<button
						type="button"
						className="fab-main"
						title="Télécharger tous les posts"
						onClick={downloadAll}
						disabled={isExporting}
					>
						<i className={isExporting ? "fa-solid fa-spinner fa-spin" : "fa-solid fa-download"}></i>
					</button>
				</div>
			)}
		</>
	);
}
