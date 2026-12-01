import { matchFormat, EpisodeDataFromSource, ExtractedData } from "@personal-tracker/shared/broadcast";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { FormProvider, SubmitHandler, useForm } from "react-hook-form";

import FoldablePanel from "../../../components/form/FoldablePanel";
import { saveNodeLinks } from "../../../components/links/link-api";
import { toSaveLinks } from "../../../components/links/NodeLinkRows.utils";
import Modal from "../../../components/modal/Modal";
import MutationError from "../../../components/status/MutationError";
import { useOptionalSuspenseQuery } from "../../../hooks/use-optional-suspense-query";
import { formatDate, formatDateTime, getCurrentOrPreviousDate } from "../../../utils";
import {
	getDirectLatestEpisodes,
	getInfoFromLink,
	getLatestEpisodes,
	planLatestEpisode,
	programDetailsQuery,
	programsQuery,
	save,
} from "../api";
import { toLines } from "../episode-lines";
import EpisodeForm from "../forms/EpisodeForm";
import { type EpisodeInputs, onSubmitEpisode } from "../forms/EpisodeForm.utils";
import ProgramForm from "../forms/ProgramForm";
import { onSubmitProgram, type ProgramInputs } from "../forms/ProgramForm.utils";

interface Inputs extends EpisodeInputs, ProgramInputs {
	programId: string;
}

export default function AddEpisodeModalForm({ programId, returnTo }: { programId?: string; returnTo: string }) {
	const navigate = useNavigate();
	const forceLatestRef = useRef("");
	const [initialLink, setInitialLink] = useState("");
	const [directLatestParams, setDirectLatestParams] = useState("");
	const [directLinkFolded, setDirectLinkFolded] = useState(false);
	const [latestEpisodesFolded, setLatestEpisodesFolded] = useState(false);
	const latestEpisodesKey = programId || directLatestParams;

	const queryClient = useQueryClient();
	const { data: programs } = useSuspenseQuery(programsQuery());
	const programData = useOptionalSuspenseQuery(programId ? programDetailsQuery(programId) : undefined);
	const {
		data: latestEpisodesData,
		isEnabled,
		isSuccess,
		isError,
		isFetching,
		refetch: refetchLatestEpisodes,
		// forceLatestRef is left out of the queryKey on purpose: a forced refresh must update the same cache entry
		// oxlint-disable-next-line @tanstack/query/exhaustive-deps
	} = useQuery({
		queryKey: ["program", "latest", programId || directLatestParams],
		queryFn: () => {
			if (programId) {
				return getLatestEpisodes(programId, forceLatestRef.current);
			} else if (directLatestParams) {
				return getDirectLatestEpisodes(directLatestParams);
			}
		},
		enabled: Boolean((programId && Object.keys(programData?.refs ?? {}).length > 0) || directLatestParams),
	});

	// read-only GET triggered on click (fills the form): no cached query to invalidate
	// oxlint-disable-next-line react-doctor/query-mutation-missing-invalidation
	const extractMutation = useMutation({
		mutationFn: getInfoFromLink,
	});
	// the episode, then its links. A failure of the links keeps the modal open: the created episode is then in the form,
	// so a new submit updates it instead of creating it again.
	const saveMutation = useMutation({
		mutationFn: async (data: Inputs) => {
			const dataEpisode = onSubmitEpisode(data);
			const saved = await save({
				episode: dataEpisode,
				programId: data.programId,
				...(!data.programId ? { program: showAddProgramPanel ? onSubmitProgram(data) : {} } : {}),
			});
			let episodeId: string = (dataEpisode as { episodeId?: string }).episodeId ?? "";
			if (!(dataEpisode as { id?: string }).id) {
				// a new program answers with its episodes, a new episode alone
				const created = toLines(data.programId ? [saved] : saved.episodes).reduce((a, b) =>
					(a.created ?? "") > (b.created ?? "") ? a : b,
				);
				episodeId = created.episodeId;
				if (!data.programId) {
					methods.setValue("programId", saved.id);
					setShowAddProgramPanel(false);
				}
				methods.setValue("episode", { ...methods.getValues("episode"), id: created.id, episodeId } as any);
			}
			const links = toSaveLinks(data.links);
			if (links.links.length) {
				await saveNodeLinks(episodeId, links);
			}
		},
		onSuccess: () => {
			methods.reset();
			closeModal();
		},
		onSettled: () => {
			queryClient.invalidateQueries({ queryKey: ["programs"] });
			queryClient.invalidateQueries({ queryKey: ["program"] });
			queryClient.invalidateQueries({ queryKey: ["links"] });
		},
	});

	const [searchText, setSearchText] = useState("");

	// "Ajouter à la liste": planned, without view; the modal stays open
	const planMutation = useMutation({
		mutationFn: (episode: EpisodeDataFromSource) =>
			planLatestEpisode(programId!, episode, programData?.formats ?? []),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["programs"] });
			queryClient.invalidateQueries({ queryKey: ["program"] });
		},
	});

	const methods = useForm<Inputs>({
		defaultValues: {
			episode: {
				date: getCurrentOrPreviousDate(),
				tags: [],
				contextTags: [],
				ignoredTags: [],
			},
			programId,
		},
	});

	const [extractedData, setExtractedData] = useState<ExtractedData | null>(null);
	const [showAddProgramPanel, setShowAddProgramPanel] = useState(false);

	function changeInitialLink(e: React.ChangeEvent<HTMLInputElement>) {
		setInitialLink(e.target.value);
	}

	// the program's format whose match rule fits the title (changeable before saving)
	function preselectFormat(title: string) {
		methods.setValue("episode.formatId", matchFormat(programData?.formats ?? [], title)?.id ?? "");
	}

	function selectSuggestedProgram(programId: string) {
		methods.setValue("programId", programId);
	}
	function addNewProgram(b: boolean) {
		methods.setValue("programId", "");
		if (extractedData?.author) {
			methods.setValue("program.name", extractedData.author?.name ?? "");
			methods.setValue("program.description", extractedData.author?.description ?? "");
			methods.setValue("program.type", extractedData.author?.type ?? "");
			methods.setValue(
				"program.refs",
				extractedData.author.type === "youtube"
					? [{ key: "youtubeChannelId", value: extractedData.author.channelId ?? "" }]
					: [],
			);
			methods.setValue("program.links", [{ value: extractedData.author?.url ?? "" }]);
		}
		setShowAddProgramPanel(b);
	}

	function extractLink() {
		setExtractedData(null);
		extractMutation.mutate(initialLink, {
			onSuccess: (data) => {
				if (data) {
					methods.setValue("episode.name", data.title);
					methods.setValue("episode.duration", data.durationInMinutes);
					methods.setValue("episode.type", data.type);
					methods.setValue("episode.link", data.link ?? "");
					methods.setValue("episode.externalId", data.id ?? "");
					methods.setValue("episode.description", data.description ?? "");
					methods.setValue("episode.cover", data.cover ?? "");
					preselectFormat(data.title);
					setExtractedData(data);
				}
			},
		});
	}

	function onChangeProgramId() {
		setShowAddProgramPanel(false);
		methods.setValue("program", { name: "" });
	}

	function closeModal() {
		setShowAddProgramPanel(false);
		methods.reset();
		setExtractedData(null);
		setInitialLink("");
		setSearchText("");
		navigate({
			to: returnTo,
			replace: true,
			resetScroll: false,
		});
	}

	const onSubmit: SubmitHandler<Inputs> = (data) => saveMutation.mutate(data);

	function selectEpisode(id: string) {
		const selectedEpisode = latestEpisodesData?.latestEpisodes.find((episode) => episode.id === id);
		if (selectedEpisode) {
			setLatestEpisodesFolded(true);
			const link = selectedEpisode.link ?? "";
			methods.setValue("episode.name", selectedEpisode.title);
			methods.setValue("episode.duration", selectedEpisode.durationInMinutes);
			methods.setValue("episode.date", getCurrentOrPreviousDate());
			methods.setValue("episode.link", selectedEpisode.link ?? "");
			methods.setValue("episode.type", selectedEpisode.type);
			methods.setValue("episode.externalId", selectedEpisode.id);
			methods.setValue("episode.releaseDate", selectedEpisode.date);
			methods.setValue("episode.description", selectedEpisode.description ?? "");
			methods.setValue("episode.cover", selectedEpisode.cover ?? "");
			preselectFormat(selectedEpisode.title);

			if (!selectedEpisode.durationInMinutes) {
				extractMutation.mutate(link, {
					onSuccess: (data) => {
						if (data && data.durationInMinutes) {
							methods.setValue("episode.duration", data.durationInMinutes);
						}
					},
				});
			}
		}
	}

	// Process episodes to display in the quick zone
	let quickAccessEpisodes: Array<EpisodeDataFromSource> = (latestEpisodesData?.latestEpisodes ?? []).slice();
	if (searchText) {
		quickAccessEpisodes = quickAccessEpisodes.filter((ep) =>
			ep.title.toLocaleLowerCase().includes(searchText.toLocaleLowerCase()),
		);
	}
	quickAccessEpisodes = quickAccessEpisodes.splice(0, 5);

	function askLatestEpisodes(type: string, url: string) {
		setDirectLatestParams(`?url=${url}&type=${type}`);
	}

	async function refreshLatestEpisodes(type: string) {
		forceLatestRef.current = type;
		await refetchLatestEpisodes();
		forceLatestRef.current = "";
	}

	return (
		<FormProvider {...methods}>
			<form onSubmit={methods.handleSubmit(onSubmit)}>
				<Modal
					className={`form modal ${showAddProgramPanel ? "dialog-extralarge" : "dialog-large"}`}
					isOpen={true}
					onClose={closeModal}
					hasCloseBtn={true}
				>
					<div className="dialog-header">
						<h2 id="dialog-title">Ajouter épisode</h2>
					</div>

					<div className="dialog-body double-panel">
						<div className="form_part_1">
							{latestEpisodesKey && isEnabled && (
								<FoldablePanel
									className={"latest"}
									folded={latestEpisodesFolded}
									onToggle={() => setLatestEpisodesFolded(!latestEpisodesFolded)}
									titleContent={
										!isError && (
											<h3>
												Accès rapide :
												<span>
													<input
														type="text"
														value={searchText}
														onChange={(e) => setSearchText(e.target.value ?? "")}
														placeholder={
															!isFetching
																? `Recherche dans ${latestEpisodesData?.latestEpisodes?.length} épisodes`
																: ""
														}
														disabled={isFetching}
													/>
												</span>
												{Object.keys(programData?.refs ?? {}).map((key) => (
													<span key={key}>
														<button
															type="button"
															onClick={() => refreshLatestEpisodes(key)}
															disabled={isFetching}
															className={`button-${key}`}
														>
															<span className="icon-badge-wrap">
																{key === "youtubeChannelId" && (
																	<i className="fa-brands fa-youtube"></i>
																)}
																{key === "youtubePlaylistId" && (
																	<i className="fa-solid fa-list"></i>
																)}
																{key === "rss" && <i className="fa-solid fa-rss"></i>}
																{key === latestEpisodesData?.type && (
																	<i className="fa-solid fa-circle-check icon-badge lightgreen"></i>
																)}
															</span>
														</button>
														{key === latestEpisodesData?.type && (
															<span className={`tooltip tooltip-${key}`}>
																Dernier refresh : <br />
																{formatDateTime(latestEpisodesData.dateTimeUtc)}
															</span>
														)}
													</span>
												))}
											</h3>
										)
									}
									panelContent={
										<>
											{isFetching && <div className="loading">Chargement en cours&hellip;</div>}
											{isError && !isFetching && (
												<div className="error">
													Impossible de récupérer les derniers épisodes.
												</div>
											)}
											{isSuccess && !isFetching && (
												<ul className="monospace">
													{quickAccessEpisodes.map((episode) => (
														<li key={episode.id}>
															<a onClick={() => selectEpisode(episode.id)}>
																<span className={episode.view ? "icon-badge-wrap" : ""}>
																	<span className="date smalltext">
																		{formatDate(episode.date)}
																	</span>
																	{Boolean(episode.view) && (
																		<i className="fa-solid fa-circle-check icon-badge lightgreen"></i>
																	)}
																</span>

																<span className="titleName">{episode.title}</span>
																{Boolean(episode.duration) && (
																	<span className="duration">{episode.duration}</span>
																)}
															</a>
															{/* always there, empty or not, to keep the durations aligned */}
															<span className="episode-action">
																{episode.status === "planned" && (
																	<span className="episode-status" title="À voir">
																		<i className="fa-solid fa-bookmark"></i>
																	</span>
																)}
																{episode.status === "skipped" && (
																	<span className="episode-status" title="Ignoré">
																		<i className="fa-solid fa-ban"></i>
																	</span>
																)}
																{programId &&
																	!episode.view &&
																	episode.status !== "planned" && (
																		<button
																			type="button"
																			title="Ajouter à la liste"
																			aria-label={`Ajouter « ${episode.title} » à la liste`}
																			disabled={planMutation.isPending}
																			onClick={() => planMutation.mutate(episode)}
																		>
																			<i className="fa-regular fa-bookmark"></i>
																		</button>
																	)}
															</span>
														</li>
													))}
												</ul>
											)}
										</>
									}
								></FoldablePanel>
							)}
							<FoldablePanel
								className={"directLink"}
								folded={directLinkFolded}
								onToggle={() => setDirectLinkFolded(!directLinkFolded)}
								titleContent={
									<h3>
										Lien direct :
										<span>
											<input
												id="new-link"
												type="text"
												onChange={changeInitialLink}
												value={initialLink}
												autoComplete="off"
											/>
											<button
												type="button"
												onClick={extractLink}
												disabled={!initialLink || extractMutation.isPending}
											>
												Extraire
											</button>
										</span>
									</h3>
								}
								panelContent={
									<ul className="monospace">
										{(extractedData?.suggestedPrograms ?? []).map((channel) => (
											<li key={channel.id}>
												<a onClick={() => selectSuggestedProgram(channel.id)}>
													<span className="titleName">
														{channel.name}
														{Boolean(channel.author) && <> par {channel.author}</>}
													</span>
												</a>
											</li>
										))}
									</ul>
								}
							></FoldablePanel>
							<div className="panel program">
								<div className="title">
									<h3>Programme</h3>
									<button
										type="button"
										onClick={() => addNewProgram(true)}
										title="Ajouter un nouveau programme"
									>
										+
									</button>
								</div>
								<div className="form-grid">
									<label className="form-field full-width">
										<select {...methods.register("programId", { onChange: onChangeProgramId })}>
											<option value=""></option>
											{programs.map((channel) => (
												<option value={channel.id} key={channel.id}>
													{channel.name}
												</option>
											))}
										</select>
									</label>
								</div>
							</div>
							<EpisodeForm links />
							<MutationError error={extractMutation.error ?? planMutation.error} />
						</div>
						{showAddProgramPanel && (
							<div className="form_part_2">
								<h3>Nouveau programme</h3>
								<ProgramForm onLatestAsked={askLatestEpisodes} />
							</div>
						)}
					</div>

					<div className="dialog-footer">
						<MutationError error={saveMutation.error} />
						<button type="button" onClick={closeModal}>
							Annuler
						</button>
						<button type="submit" className="main" disabled={saveMutation.isPending}>
							Enregistrer
						</button>
					</div>
				</Modal>
			</form>
		</FormProvider>
	);
}
