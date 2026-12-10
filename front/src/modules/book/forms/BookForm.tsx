import { zodResolver } from "@hookform/resolvers/zod";
import { type LookupWork, SaveBookResponse } from "@personal-tracker/shared/book";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { FormProvider, useFieldArray, useForm, useWatch } from "react-hook-form";

import type { FormData } from "./BookForm.utils";

import Badge from "../../../components/display/Badge";
import CreditRows from "../../../components/entities/CreditRows";
import BadgeEdit from "../../../components/form/BadgeEdit";
import Modal from "../../../components/modal/Modal";
import MutationError from "../../../components/status/MutationError";
import { useOptionalSuspenseQuery } from "../../../hooks/use-optional-suspense-query";
import { languageName } from "../../../utils";
import { bookDetailsQuery, bookTaxonomyQuery, saveBook } from "../api";
import BookLookup from "../components/BookLookup";
import { BOOK_TYPE_LABELS } from "../utils";
import { BookFormSchema, BookFormSchemaTransformation } from "./BookForm.utils";

export default function BookForm({ bookId, returnTo }: { bookId?: string; returnTo: string }) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const data = useOptionalSuspenseQuery(bookId ? bookDetailsQuery(bookId) : undefined);

	const form = useForm<FormData>({
		// data is loaded before the modal opens: applied once, never overwritten by a background refetch
		defaultValues: {
			...(data as any),
			authors: data?.authors.map(({ entityId, creditedAs }) => ({ entityId, creditedAs: creditedAs ?? "" })) ?? [
				{ entityId: "", creditedAs: "" },
			],
			type: data?.type ?? "",
			genre: data?.genre ?? "",
			subgenres: data?.subgenres.map((value) => ({ value })) ?? [],
			tags: data?.tags.map((value) => ({ value })) ?? [],
		},
		resolver: zodResolver(BookFormSchema),
	});
	const {
		control,
		register,
		handleSubmit,
		reset,
		setValue,
		formState: { errors },
	} = form;
	const [originalLanguage, country, genre] = useWatch({ control, name: ["originalLanguage", "country", "genre"] });
	const subgenres = useFieldArray({ control, name: "subgenres" });
	const tags = useFieldArray({ control, name: "tags" });
	// the values already used, suggested by the inputs: the subgenres of the genre typed
	const { data: taxonomy } = useQuery(bookTaxonomyQuery());
	const hasGenre = genre.trim() !== "";
	const knownSubgenres = taxonomy?.genres.find((known) => known.genre === genre.trim())?.subgenres ?? [];
	// the ISBN of the Open Library search the form was filled from: its first edition is filled from it next
	const [lookupIsbn, setLookupIsbn] = useState<string | null>(null);

	function fillFromLookup(work: LookupWork, isbn: string | null) {
		setValue("book", work.title, { shouldDirty: true });
		setValue("originalYear", work.originalYear, { shouldDirty: true });
		setValue("externalIds", { [work.source]: work.externalId });
		// an author not matched to an entity: an empty picker, looking for that name
		setValue(
			"authors",
			work.authors.length
				? work.authors.map(({ name, entityId }) => ({
						entityId: entityId ?? "",
						creditedAs: "",
						hint: entityId ? undefined : name,
					}))
				: [{ entityId: "", creditedAs: "" }],
		);
		setLookupIsbn(isbn);
	}

	// the fields keep their values, but the book no longer comes from that result
	function clearLookup() {
		setValue("externalIds", {});
		setLookupIsbn(null);
	}

	const saveMutation = useMutation({
		mutationFn: saveBook,
		onSuccess: (data: SaveBookResponse) => {
			reset();
			queryClient.invalidateQueries({ queryKey: ["reading", "books"] });
			queryClient.invalidateQueries({ queryKey: bookTaxonomyQuery().queryKey });
			if (bookId) {
				closeModal();
			} else if (lookupIsbn && data.editions[0]) {
				// its first edition, filled from that ISBN
				navigate({
					to: "/book/book/$bookId/edition/$editionId/edit",
					params: { bookId: data.id, editionId: data.editions[0].id },
					search: { returnTo: `/book/book/${data.id}`, isbn: lookupIsbn },
					replace: true,
				});
			} else {
				// Insert
				navigate({
					to: "/book/book/$bookId",
					params: { bookId: data.id },
					replace: true,
				});
			}
		},
	});

	const onSubmit = (data: FormData) => {
		const finalData = BookFormSchemaTransformation.parse(data);
		saveMutation.mutate(finalData);
	};
	function closeModal() {
		navigate({
			to: returnTo,
			replace: true,
			resetScroll: false,
		});
	}

	return (
		<FormProvider {...form}>
			<form onSubmit={handleSubmit(onSubmit)}>
				<Modal className={"modal form dialog-medium"} isOpen={true} onClose={closeModal} hasCloseBtn={true}>
					<div className="dialog-header">
						<h2 id="dialog-title">{bookId ? "Modifier le livre" : "Ajouter un livre"}</h2>
					</div>
					<div className="dialog-body">
						{!bookId && <BookLookup onPick={fillFromLookup} onClear={clearLookup} />}
						<div className="panel">
							<h3>Général</h3>
							<div className="form-grid">
								<CreditRows
									name="authors"
									label="Auteur·ices"
									kind="person"
									required
									error={errors.authors ? "Au moins un auteur est obligatoire" : undefined}
								/>
								<label className="form-field full-width">
									<span>
										Nom <span className="req">*</span>
									</span>
									<input {...register("book", { required: true })} type="text" autoComplete="off" />
									{errors.book && <span className="error">Le nom est obligatoire</span>}
								</label>
								<label className="form-field">
									<span>Langue originale</span>
									<div>
										<input
											{...register("originalLanguage")}
											aria-label="Langue originale"
											type="text"
											maxLength={2}
											pattern="[a-z]{2}"
											title="Code ISO 639-1 en minuscules : fr, en, ja…"
											autoComplete="off"
										/>{" "}
										{originalLanguage && languageName(originalLanguage)}
									</div>
									{errors.originalLanguage && (
										<span className="error">Code de langue à 2 lettres (fr, en, ja…)</span>
									)}
								</label>
								<label className="form-field">
									<span>Année de publication</span>
									<input
										{...register("originalYear", {
											setValueAs: (v) =>
												v === "" || v === null || v === undefined ? null : Number(v),
										})}
										type="number"
									/>
								</label>
								<label className="form-field">
									<span>Pays</span>
									<div>
										<input
											{...register("country")}
											aria-label="Pays"
											type="text"
											maxLength={2}
											pattern="[a-z]{2}"
											title="Code ISO 3166-1 en minuscules : fr, us, jp…"
											autoComplete="off"
										/>{" "}
										<span className={`fi fi-${country}`}></span>
									</div>
									{errors.country && (
										<span className="error">Code de pays à 2 lettres (fr, us, jp…)</span>
									)}
								</label>
							</div>
						</div>
						<div className="panel">
							<h3>Classification</h3>
							<div className="form-grid">
								<label className="form-field">
									<span>Type</span>
									<select {...register("type")}>
										<option value="">Non renseigné</option>
										{Object.entries(BOOK_TYPE_LABELS).map(([value, label]) => (
											<option key={value} value={value}>
												{label}
											</option>
										))}
									</select>
								</label>
								<label className="form-field">
									<span>Genre</span>
									<input {...register("genre")} type="text" list="book-genres" autoComplete="off" />
									<datalist id="book-genres">
										{taxonomy?.genres.map((known) => (
											<option key={known.genre} value={known.genre} />
										))}
									</datalist>
								</label>
								<div className="form-field full-width">
									<span>Sous-genres</span>
									<div>
										{subgenres.fields.map((field, index) => (
											<BadgeEdit
												key={field.id}
												icon="fa-solid fa-shapes"
												color="white"
												backgroundColor="steelblue"
												className="badge-edit"
												onClickRemove={() => subgenres.remove(index)}
											>
												<input
													type="text"
													list="book-subgenres"
													aria-label={`Sous-genre ${index + 1}`}
													autoComplete="off"
													{...register(`subgenres.${index}.value` as const)}
												/>
											</BadgeEdit>
										))}
										{hasGenre ? (
											<Badge
												icon="fa-solid fa-plus"
												name="Ajouter un sous-genre"
												color="white"
												backgroundColor="unset"
												onClick={() => subgenres.append({ value: "" })}
												className="badge-add"
											/>
										) : (
											<span className="hint">
												{subgenres.fields.length
													? "Sans genre, les sous-genres ne seront pas enregistrés"
													: "Choisir un genre pour ajouter des sous-genres"}
											</span>
										)}
									</div>
									<datalist id="book-subgenres">
										{knownSubgenres.map((subgenre) => (
											<option key={subgenre} value={subgenre} />
										))}
									</datalist>
								</div>
								<div className="form-field full-width">
									<span>Tags</span>
									<div>
										{tags.fields.map((field, index) => (
											<BadgeEdit
												key={field.id}
												icon="fa-solid fa-tag"
												color="white"
												backgroundColor="green"
												className="badge-edit"
												onClickRemove={() => tags.remove(index)}
											>
												<input
													type="text"
													list="book-tags"
													aria-label={`Tag ${index + 1}`}
													autoComplete="off"
													{...register(`tags.${index}.value` as const)}
												/>
											</BadgeEdit>
										))}
										<Badge
											icon="fa-solid fa-plus"
											name="Ajouter un tag"
											color="white"
											backgroundColor="unset"
											onClick={() => tags.append({ value: "" })}
											className="badge-add"
										/>
									</div>
									<datalist id="book-tags">
										{taxonomy?.tags.map((tag) => (
											<option key={tag} value={tag} />
										))}
									</datalist>
								</div>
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
				</Modal>
			</form>
		</FormProvider>
	);
}
