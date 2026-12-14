import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { FormProvider, SubmitHandler, useForm } from "react-hook-form";

import { nodeLinksQuery, saveNodeLinks } from "../../../components/links/link-api";
import NodeLinkRows from "../../../components/links/NodeLinkRows";
import { type LinkInput, toLinkInputs, toSaveLinks } from "../../../components/links/NodeLinkRows.utils";
import Modal from "../../../components/modal/Modal";
import MutationError from "../../../components/status/MutationError";
import { albumQuery, updateAlbum } from "../api";
import AlbumFields from "../forms/AlbumFields";
import { type AlbumInput, toAlbumInput, toSaveAlbum } from "../forms/music-form.utils";

type EditAlbumForm = { album: AlbumInput; links: Array<LinkInput> };

export default function EditAlbumModalForm({ albumId, returnTo }: { albumId: string; returnTo: string }) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();

	const { data: album } = useSuspenseQuery(albumQuery(albumId));
	const { data: nodeLinks } = useSuspenseQuery(nodeLinksQuery(albumId));

	const methods = useForm<EditAlbumForm>({
		// data is loaded before the modal opens: applied once, never overwritten by a background refetch
		defaultValues: { album: toAlbumInput(album), links: toLinkInputs(nodeLinks.outgoing) },
	});

	const saveMutation = useMutation({
		mutationFn: async ({ album, links }: EditAlbumForm) => {
			await updateAlbum(albumId, toSaveAlbum(album));
			await saveNodeLinks(albumId, toSaveLinks(links));
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["music"] });
			queryClient.invalidateQueries({ queryKey: ["links"] });
			closeModal();
		},
	});

	function closeModal() {
		methods.reset();
		navigate({ to: returnTo, replace: true, resetScroll: false });
	}

	const onSubmit: SubmitHandler<EditAlbumForm> = (data) => saveMutation.mutate(data);

	return (
		<FormProvider {...methods}>
			<form onSubmit={methods.handleSubmit(onSubmit)}>
				<Modal className={"modal form dialog-medium"} isOpen={true} onClose={closeModal} hasCloseBtn={true}>
					<div className="dialog-header">
						<h2 id="dialog-title">Modifier l'album</h2>
					</div>
					<div className="dialog-body">
						<div className="single-panel">
							<div className="panel">
								<h3>Album</h3>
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
