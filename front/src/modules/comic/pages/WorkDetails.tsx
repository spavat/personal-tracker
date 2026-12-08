import type { Edition, Reading, Work } from "@personal-tracker/shared/comic";

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useHotkeys } from "react-hotkeys-hook";
import { Fragment } from "react/jsx-runtime";

import ContextTagBadge from "../../../components/display/ContextTagBadge";
import DayDate from "../../../components/display/DayDate";
import SiteLink from "../../../components/display/SiteLink";
import SeriesPath from "../../../components/series/SeriesPath";
import MutationError from "../../../components/status/MutationError";
import { useStoredValue } from "../../../hooks/stored-value";
import { useIsOwner } from "../../../hooks/use-is-owner";
import { getCurrentOrPreviousDate } from "../../../utils";
import { saveReading, workDetailsQuery } from "../api";
import EntityLinks from "../components/EntityLinks";
import KindBadges from "../components/KindBadges";
import { coverSrc } from "../images";
import {
	contributorsByRole,
	editionLabel,
	getNextNumber,
	mergeReadings,
	readingName,
	ROLE_LABELS,
	STATUS_LABELS,
} from "../utils";

// the navigation options of a modal over the work
function useOverWork(workId: string) {
	const location = useLocation();
	return {
		search: { returnTo: location.pathname },
		replace: true,
		resetScroll: false,
		mask: { to: "/comic/work/$workId", params: { workId } },
	} as const;
}

export default function WorkDetails({ workId }: { workId: string }) {
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const isOwner = useIsOwner();

	const overWork = useOverWork(workId);

	useHotkeys(
		"ctrl+shift+n",
		() => navigate({ to: "/comic/work/$workId/reading/add", params: { workId }, ...overWork }),
		{
			enabled: isOwner,
			preventDefault: true,
		},
	);

	const [groupReadings, setGroupReadings] = useStoredValue("comic_details_groupReadings", false);
	const [groupByEdition, setGroupByEdition] = useStoredValue("comic_details_groupByEdition", false);

	const { data: work } = useSuspenseQuery(workDetailsQuery(workId));

	const saveMutation = useMutation({
		mutationFn: saveReading,
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["comic"] }),
	});

	// the next number on the same edition, today
	function quickAddReading(reading: Reading) {
		saveMutation.mutate({
			id: workId,
			reading: {
				editionId: reading.editionId,
				unit: reading.unit,
				number: getNextNumber(reading.number),
				title: null,
				date: getCurrentOrPreviousDate(),
				tags: reading.tags,
			},
		});
	}

	return (
		<div className="details">
			<div className="presentation">
				<div className="title">
					<h2>
						{work.title}
						{isOwner && (
							<button
								type="button"
								title="Modifier l'œuvre"
								onClick={() =>
									navigate({ to: "/comic/work/$workId/edit", params: { workId }, ...overWork })
								}
							>
								<i className="fa-regular fa-pen-to-square"></i>
							</button>
						)}
					</h2>
					{work.altTitle && <span className="subTitle">{work.altTitle}</span>}
				</div>
				<div className="general">
					{work.cover && (
						<img src={coverSrc(work.cover)} alt={`Couverture de ${work.title}`} className="cover" />
					)}
					<div>
						<p>
							<KindBadges work={work} />
						</p>
						{contributorsByRole(work.contributors).map(([role, credits]) => (
							<p key={role}>
								{ROLE_LABELS[role]} :{" "}
								<b>
									<EntityLinks credits={credits} />
								</b>
							</p>
						))}
						{work.publisher && (
							<p>
								Éditeur original :{" "}
								<b>
									<Link to="/entities/$entityId" params={{ entityId: work.publisher.id }}>
										{work.publisher.name}
									</Link>
								</b>
							</p>
						)}
						<p>
							Statut : <b>{STATUS_LABELS[work.status]}</b>
							<br />
							Genres : <b>{work.genres.join(", ")}</b>
							{work.series.map((series) => (
								<span key={series.id}>
									<br />
									Série : <SeriesPath series={series} to="/comic/series/$seriesId" />
								</span>
							))}
						</p>
						{work.links.length > 0 && (
							<p>
								Liens :{" "}
								{work.links.map((url) => (
									<Fragment key={url}>
										<SiteLink url={url} />{" "}
									</Fragment>
								))}
							</p>
						)}
						<Editions work={work} isOwner={isOwner} />
					</div>
				</div>
				<div className="stats"></div>
			</div>

			<h2>
				Lectures
				<label>
					<input
						type="checkbox"
						checked={groupByEdition}
						onChange={(e) => setGroupByEdition(e.target.checked)}
					/>{" "}
					Grouper par édition
				</label>
				<label>
					<input
						type="checkbox"
						checked={groupReadings}
						onChange={(e) => setGroupReadings(e.target.checked)}
					/>{" "}
					Grouper les lectures
				</label>
			</h2>
			<MutationError error={saveMutation.error} />
			<ReadingsTable
				work={work}
				groupByEdition={groupByEdition}
				groupReadings={groupReadings}
				isOwner={isOwner}
				quickAddReading={quickAddReading}
			/>

			{isOwner && (
				<div className="fab-container">
					<button
						type="button"
						className="fab-main"
						title="Ajouter une lecture"
						onClick={() =>
							navigate({ to: "/comic/work/$workId/reading/add", params: { workId }, ...overWork })
						}
					>
						<div className="pulse"></div>
						<div className="heart-line">
							<i className="fa-solid fa-plus"></i>
						</div>
					</button>
				</div>
			)}

			<Outlet />
		</div>
	);
}

// the editions of the work, with their actions
function Editions({ work, isOwner }: { work: Work; isOwner: boolean }) {
	const navigate = useNavigate();
	const overWork = useOverWork(work.id);
	const workId = work.id;

	return (
		<div className="editions">
			<p>
				Éditions :
				{isOwner && (
					<button
						type="button"
						title="Ajouter une édition"
						onClick={() =>
							navigate({ to: "/comic/work/$workId/edition/add", params: { workId }, ...overWork })
						}
					>
						<i className="fa-regular fa-plus"></i>
					</button>
				)}
			</p>
			<ul>
				{work.editions.map((edition) => {
					const translators = edition.translators;
					return (
						<li key={edition.id} className="edition">
							{edition.title && <i>{edition.title} : </i>}
							<b>{editionLabel(edition)}</b>
							{translators.length > 0 && (
								<>
									{" "}
									(traduction : <EntityLinks credits={translators} />)
								</>
							)}
							{isOwner && (
								<>
									<button
										type="button"
										title="Modifier l'édition"
										onClick={() =>
											navigate({
												to: "/comic/work/$workId/edition/$editionId/edit",
												params: { workId, editionId: edition.id },
												...overWork,
											})
										}
									>
										<i className="fa-regular fa-pen-to-square"></i>
									</button>
									<button
										type="button"
										title="Supprimer l'édition"
										onClick={() =>
											navigate({
												to: "/comic/work/$workId/edition/$editionId/delete",
												params: { workId, editionId: edition.id },
												...overWork,
											})
										}
									>
										<i className="fa-regular fa-trash-can"></i>
									</button>
								</>
							)}
						</li>
					);
				})}
			</ul>
		</div>
	);
}

const latestFirst = (r1: Reading, r2: Reading) =>
	r2.date.localeCompare(r1.date) || r2.created.localeCompare(r1.created);

// the readings of the work, the latest first: all together, or under their edition
function ReadingsTable({
	work,
	groupByEdition,
	groupReadings,
	isOwner,
	quickAddReading,
}: {
	work: Work;
	groupByEdition: boolean;
	groupReadings: boolean;
	isOwner: boolean;
	quickAddReading: (reading: Reading) => void;
}) {
	const navigate = useNavigate();
	const overWork = useOverWork(work.id);
	const workId = work.id;
	const editions = new Map(work.editions.map((edition) => [edition.id, edition]));

	const groups: Array<{ edition?: Edition; readings: Array<Reading> }> = groupByEdition
		? work.editions.map((edition) => ({ edition, readings: edition.readings.toSorted(latestFirst) }))
		: [{ readings: work.editions.flatMap(({ readings }) => readings).toSorted(latestFirst) }];
	let index = 1;

	return (
		<table className="list readings alternate responsive">
			<thead>
				<tr>
					<th className="cell-index"></th>
					<th className="cell-date">Date</th>
					<th className="cell-text">Nom</th>
					<th className="cell-text">Édition</th>
					{isOwner && <th>Actions</th>}
				</tr>
			</thead>
			<tbody>
				{groups.map(({ edition, readings }) => (
					<Fragment key={edition?.id ?? "all"}>
						{edition && (
							<tr className="edition-group">
								<td colSpan={5}>
									<span className="title">{editionLabel(edition)}</span>{" "}
									<span className="subtitle">({readings.length})</span>
								</td>
							</tr>
						)}
						{(groupReadings
							? mergeReadings(readings, { sort: "desc" })
							: readings.map((reading) => ({ ...reading, count: 1, lastReading: reading }))
						).map((reading) => {
							const actionsDisabled = reading.count > 1;
							const classDisabled = actionsDisabled ? "disabled" : "";
							const readingEdition = editions.get(reading.editionId);
							return (
								<tr key={reading.id}>
									<td className="cell-index">{index++}</td>
									<td className="cell-date" data-label="Date">
										<DayDate date={reading.date} />
									</td>
									<td className="cell-text">
										{readingName(reading)}
										{reading.title ? ` - ${reading.title}` : ""}
										{reading.tags.map((tag) => (
											<ContextTagBadge key={tag} name={tag} />
										))}
									</td>
									<td className="cell-text" data-label="Édition">
										{readingEdition && editionLabel(readingEdition)}
									</td>
									{isOwner && (
										<td data-label="Actions">
											<button
												type="button"
												onDoubleClick={() => quickAddReading(reading.lastReading)}
												title="Ajouter le suivant"
											>
												<i className="fa-regular fa-circle-up"></i>
											</button>
											&nbsp;
											<button
												type="button"
												title="Modifier la lecture"
												disabled={actionsDisabled}
												onClick={() =>
													navigate({
														to: "/comic/work/$workId/reading/$readingId/edit",
														params: { workId, readingId: reading.id },
														...overWork,
													})
												}
											>
												<i className={`${classDisabled} fa-regular fa-pen-to-square`}></i>
											</button>
											&nbsp;
											<button
												type="button"
												title="Supprimer la lecture"
												disabled={actionsDisabled}
												onClick={() =>
													navigate({
														to: "/comic/work/$workId/reading/$readingId/delete",
														params: { workId, readingId: reading.id },
														...overWork,
													})
												}
											>
												<i className={`${classDisabled} fa-regular fa-trash-can`}></i>
											</button>
										</td>
									)}
								</tr>
							);
						})}
					</Fragment>
				))}
			</tbody>
		</table>
	);
}
