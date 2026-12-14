import type { ExternalIds } from "@personal-tracker/shared/common";

import { useSuspenseQuery } from "@tanstack/react-query";
import { Outlet, useLocation, useNavigate } from "@tanstack/react-router";

import SiteLink from "../../../components/display/SiteLink";
import { KIND_LABELS } from "../../../components/entities/entity-kinds";
import PageTitle from "../../../components/layout/PageTitle";
import NodeLinksView from "../../../components/links/NodeLinksView";
import { useIsOwner } from "../../../hooks/use-is-owner";
import { entityDetailsQuery } from "../api";
import EntityPortrait from "../components/EntityPortrait";
import { EXTERNAL_SOURCES, MEDIUM_LABELS, MODULE_NAME } from "../constants";
import BooksSection from "../sections/BooksSection";
import BroadcastSection from "../sections/BroadcastSection";
import ComicSection from "../sections/ComicSection";
import GameSection from "../sections/GameSection";
import MusicSection from "../sections/MusicSection";
import ShowSection from "../sections/ShowSection";
import { creditCounts } from "../utils";

export default function EntityDetails({ entityId }: { entityId: string }) {
	const navigate = useNavigate();
	const location = useLocation();
	const isOwner = useIsOwner();
	const { data: entity } = useSuspenseQuery(entityDetailsQuery(entityId));
	const externalIds = Object.entries(entity.externalIds) as [keyof ExternalIds, string][];
	const credits = creditCounts(entity);

	return (
		<>
			<PageTitle title={`${MODULE_NAME} > ${entity.name}`} />
			<div className="presentation-with-picture">
				<div className="picture">
					<EntityPortrait entity={entity} className="artist-picture" alt={`Portrait de ${entity.name}`} />
				</div>
				<div className="general">
					<div className="title">
						<h2>
							{entity.name}
							{isOwner && (
								<button
									type="button"
									title="Modifier"
									onClick={() =>
										navigate({
											to: "/entities/$entityId/edit",
											params: { entityId },
											search: { returnTo: location.pathname },
											replace: true,
											resetScroll: false,
											mask: { to: "/entities/$entityId", params: { entityId } },
										})
									}
								>
									<i className="fa-regular fa-pen-to-square"></i>
								</button>
							)}
							{/* an entity created by mistake: the server still refuses it while a link uses it */}
							{isOwner && credits.length === 0 && (
								<button
									type="button"
									title="Supprimer"
									onClick={() =>
										navigate({
											to: "/entities/$entityId/delete",
											params: { entityId },
											search: { returnTo: location.pathname },
											replace: true,
											resetScroll: false,
											mask: { to: "/entities/$entityId", params: { entityId } },
										})
									}
								>
									<i className="fa-regular fa-trash-can"></i>
								</button>
							)}
						</h2>
					</div>
					<span className="subtitle">
						{KIND_LABELS[entity.kind]}
						{entity.medium && <> · {MEDIUM_LABELS[entity.medium]}</>}
						{entity.sortName && <> · {entity.sortName}</>}
						{entity.realName && <> · Nom réel : {entity.realName}</>}
					</span>
					{entity.urls.length > 0 && (
						<div className="entity-urls">
							{entity.urls.map((url) => (
								<SiteLink key={url} url={url} />
							))}
						</div>
					)}
					{credits.map(({ field, icon, count, label }) => (
						<div key={field}>
							<i className={`fa-solid ${icon}`}></i> <strong>{count}</strong> {label}
						</div>
					))}
				</div>
				{externalIds.length > 0 && (
					<div className="external-ids">
						{externalIds.map(([source, id]) => (
							<a
								key={source}
								href={EXTERNAL_SOURCES[source].url(id)}
								target="_blank"
								rel="noreferrer"
								className="site-link"
							>
								<i className={EXTERNAL_SOURCES[source].icon}></i>
								{EXTERNAL_SOURCES[source].label}
							</a>
						))}
					</div>
				)}
			</div>

			{entity.show.spectacles > 0 && <ShowSection entityId={entityId} />}
			{entity.book.books > 0 && <BooksSection entityId={entityId} />}
			{entity.comic.works > 0 && <ComicSection entityId={entityId} />}
			{entity.program.programs + entity.episode.episodes > 0 && <BroadcastSection entityId={entityId} />}
			{entity.music.albums > 0 && <MusicSection entityId={entityId} />}
			{entity.game.games > 0 && <GameSection entityId={entityId} />}
			<NodeLinksView nodeId={entityId} />

			<Outlet />
		</>
	);
}
