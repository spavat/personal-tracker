import type { MusicAlbum } from "@personal-tracker/shared/music";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Controller, FormProvider, SubmitHandler, useForm, useWatch } from "react-hook-form";

import { allEntitiesQuery } from "../../../components/entities/entity-api";
import Modal from "../../../components/modal/Modal";
import MutationError from "../../../components/status/MutationError";
import { getCurrentOrPreviousDate, getDurationString } from "../../../utils";
import { albumQuery, createListening, genresQuery, searchAlbums } from "../api";
import AlbumSearchSelect from "../components/AlbumSearchSelect";
import AlbumFields from "../forms/AlbumFields";
import ListeningFields from "../forms/ListeningFields";
import {
	type AlbumInput,
	EMPTY_ALBUM,
	findSameAlbum,
	type ListeningInput,
	toArtistInputs,
	toGenreInput,
	toSaveAlbum,
	toSaveListening,
} from "../forms/music-form.utils";

type AddListeningForm = ListeningInput & {
	// the album already listened to, or a new one (`album`)
	existingAlbum: MusicAlbum | null;
	newAlbum: boolean;
	album: AlbumInput;
};

const defaultValues = (): AddListeningForm => ({
	date: getCurrentOrPreviousDate(),
	duration: null,
	contextTags: [],
	existingAlbum: null,
	newAlbum: false,
	album: EMPTY_ALBUM,
});

// What Navidrome copies of the song playing
type NavidromeData = {
	listeningDate: string;
	artist: string;
	album: string;
	releaseDate: string;
	genre: string;
	duration: number;
};

// `albumId`: listen again to an album (from the search)
export default function AddListeningModalForm({ albumId, returnTo }: { albumId?: string; returnTo?: string }) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const focusInputRef = useRef<HTMLInputElement>(null);
	// the fields hidden (the album fields of an album already listened to) are not checked
	const methods = useForm<AddListeningForm>({ defaultValues: defaultValues() });
	const { control, setValue, getValues, reset, handleSubmit, formState } = methods;
	const [newAlbum, existingAlbum] = useWatch({ control, name: ["newAlbum", "existingAlbum"] });
	const [pasteNotice, setPasteNotice] = useState("");

	const { data: givenAlbum } = useQuery({ ...albumQuery(albumId ?? ""), enabled: Boolean(albumId) });
	useEffect(() => {
		if (givenAlbum) {
			const { listenings: _listenings, ...album } = givenAlbum;
			setValue("existingAlbum", album);
		}
	}, [givenAlbum, setValue]);

	const saveMutation = useMutation({
		mutationFn: ({ existingAlbum, newAlbum, album, ...listening }: AddListeningForm) =>
			createListening({
				...toSaveListening(listening),
				...(newAlbum ? { album: toSaveAlbum(album) } : { albumId: existingAlbum!.id }),
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["music"] });
			closeModal();
		},
	});

	function closeModal() {
		reset();
		navigate({
			to: returnTo,
			replace: true,
			resetScroll: false,
		});
	}

	const onSubmit: SubmitHandler<AddListeningForm> = (data) => saveMutation.mutate(data);

	// The Navidrome data: the album already listened to of this title and these artists, else a new album filled
	// with them (each artist picked when a single entity has its name)
	const processPasteData = async (e: React.ChangeEvent<HTMLInputElement>) => {
		let data: NavidromeData;
		try {
			data = JSON.parse(e.target.value);
		} catch {
			// not (yet) the Navidrome JSON: nothing to fill
			return;
		}
		const artists = data.artist.split(" • ");
		const same = findSameAlbum(await searchAlbums(data.album), data.album, artists);
		// reset, not setValue: it also refills the artist rows
		const keep = { keepDefaultValues: true };
		if (same) {
			reset(
				{
					...getValues(),
					date: data.listeningDate,
					newAlbum: false,
					existingAlbum: same,
					// a listening of the whole album has no duration of its own
					duration: data.duration === same.duration ? null : data.duration,
				},
				keep,
			);
			setPasteNotice("Album déjà écouté");
			return;
		}
		const [entities, genres] = await Promise.all([
			queryClient.fetchQuery(allEntitiesQuery()),
			queryClient.fetchQuery(genresQuery()),
		]);
		reset(
			{
				...getValues(),
				date: data.listeningDate,
				newAlbum: true,
				existingAlbum: null,
				duration: null,
				album: {
					title: data.album,
					releaseDate: data.releaseDate ?? "",
					duration: data.duration,
					...toGenreInput(data.genre ?? "", genres),
					compilation: false,
					artists: toArtistInputs(artists, entities),
				},
			},
			keep,
		);
		setPasteNotice("Nouvel album");
	};

	return (
		<FormProvider {...methods}>
			<Modal
				className={"modal form dialog-medium"}
				isOpen={true}
				onClose={closeModal}
				hasCloseBtn={true}
				initialFocusRef={focusInputRef}
			>
				<form onSubmit={handleSubmit(onSubmit)}>
					<div className="dialog-header">
						<h2 id="dialog-title">Ajouter une écoute</h2>
					</div>
					<div className="dialog-body">
						<div className="single-panel">
							<div className="panel">
								<h3>Navidrome</h3>
								<input
									type="text"
									onChange={processPasteData}
									ref={focusInputRef}
									aria-label="Coller les données de Navidrome"
								/>
								&nbsp;&lt;-- Coller données de Navidrome local
								{pasteNotice && <span className="paste-notice"> {pasteNotice}</span>}
							</div>

							<div className="panel">
								<h3>Album</h3>
								{newAlbum ? (
									<>
										<button type="button" onClick={() => setValue("newAlbum", false)}>
											<i className="fa-solid fa-magnifying-glass"></i> Choisir un album déjà
											écouté
										</button>
										<AlbumFields />
									</>
								) : (
									<>
										<div className="full-fields-row">
											<Controller
												control={control}
												name="existingAlbum"
												rules={{ required: true }}
												render={({ field: { value, onChange } }) => (
													<AlbumSearchSelect
														value={value}
														onChange={onChange}
														aria-label="Album déjà écouté"
													/>
												)}
											/>
											<button
												type="button"
												onClick={() => {
													setValue("existingAlbum", null);
													setValue("newAlbum", true);
												}}
											>
												<i className="fa-solid fa-plus"></i> Nouvel album
											</button>
										</div>
										{existingAlbum && (
											<p className="album-summary">
												{existingAlbum.releaseDate?.substring(0, 4) ?? "????"} ·{" "}
												{getDurationString(existingAlbum.duration)} · {existingAlbum.genre}
											</p>
										)}
										{formState.errors.existingAlbum && (
											<span className="error">L'album est obligatoire</span>
										)}
									</>
								)}
							</div>

							<div className="panel">
								<h3>Écoute</h3>
								<ListeningFields />
							</div>
						</div>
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
				</form>
			</Modal>
		</FormProvider>
	);
}
