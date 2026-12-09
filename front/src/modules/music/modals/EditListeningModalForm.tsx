import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { FormProvider, SubmitHandler, useForm } from "react-hook-form";

import { nodeLinksQuery, saveNodeLinks } from "../../../components/links/link-api";
import NodeLinkRows from "../../../components/links/NodeLinkRows";
import { type LinkInput, toLinkInputs, toSaveLinks } from "../../../components/links/NodeLinkRows.utils";
import Modal from "../../../components/modal/Modal";
import MutationError from "../../../components/status/MutationError";
import { albumQuery, listeningDetailsQuery, updateAlbum, updateListening } from "../api";
import AlbumFields from "../forms/AlbumFields";
import ListeningFields from "../forms/ListeningFields";
import {
	type AlbumInput,
	type ListeningInput,
	toAlbumInput,
	toListeningInput,
	toSaveAlbum,
	toSaveListening,
} from "../forms/music-form.utils";

type EditListeningForm = ListeningInput & { album: AlbumInput; links: Array<LinkInput> };

// The listening's fields, and its album's (shared by every listening of the album, saved only when changed) with the
// album's links
export default function EditListeningModalForm({ listeningId, returnTo }: { listeningId: string; returnTo: string }) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();

	const { data: listening } = useSuspenseQuery(listeningDetailsQuery(listeningId));
	const { data: album } = useQuery(albumQuery(listening.album.id));
	const listeningsCount = album?.listenings.length ?? 1;
	const { data: nodeLinks } = useSuspenseQuery(nodeLinksQuery(listening.album.id));

	const methods = useForm<EditListeningForm>({
		// data is loaded before the modal opens: applied once, never overwritten by a background refetch
		defaultValues: {
			...toListeningInput(listening),
			album: toAlbumInput(listening.album),
			links: toLinkInputs(nodeLinks.outgoing),
		},
	});

	const saveMutation = useMutation({
		mutationFn: async ({ album, links, ...fields }: EditListeningForm) => {
			if (methods.formState.dirtyFields.album) {
				await updateAlbum(listening.album.id, toSaveAlbum(album));
			}
			await updateListening(listeningId, toSaveListening(fields));
			await saveNodeLinks(listening.album.id, toSaveLinks(links));
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["music"] });
			queryClient.invalidateQueries({ queryKey: ["links"] });
			closeModal();
		},
	});

	function closeModal() {
		methods.reset();
		navigate({
			to: returnTo,
			replace: true,
			resetScroll: false,
		});
	}

	const onSubmit: SubmitHandler<EditListeningForm> = (data) => saveMutation.mutate(data);

	return (
		<FormProvider {...methods}>
			<form onSubmit={methods.handleSubmit(onSubmit)}>
				<Modal className={"modal form dialog-medium"} isOpen={true} onClose={closeModal} hasCloseBtn={true}>
					<div className="dialog-header">
						<h2 id="dialog-title">Modifier l'écoute</h2>
					</div>
					<div className="dialog-body">
						<div className="single-panel">
							<div className="panel">
								<h3>Écoute</h3>
								<ListeningFields />
							</div>
							<div className="panel">
								<h3>Album</h3>
								{listeningsCount > 1 && (
									<p className="album-shared">
										<i className="fa-solid fa-circle-info"></i> Modifier l'album modifie ses{" "}
										{listeningsCount} écoutes.
									</p>
								)}
								<AlbumFields />
							</div>
							<div className="panel">
								<h3>Liens de l'album</h3>
								<div className="form-grid">
									<NodeLinkRows name="links" />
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
