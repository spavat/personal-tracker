import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { FormProvider, SubmitHandler, useForm } from "react-hook-form";

import Modal from "../../../components/modal/Modal";
import MutationError from "../../../components/status/MutationError";
import { saveSpectacleCreatives, spectacleDetailsQuery } from "../api";
import CreativesFormComponent from "../forms/CreativesForm";
import { CreativesForm, toCreativesForm, toSaveCreativesBody } from "../forms/CreativesForm.utils";

export default function CreativesModalForm({ spectacleId, returnTo }: { spectacleId: string; returnTo: string }) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { data } = useSuspenseQuery(spectacleDetailsQuery(spectacleId));

	const methods = useForm<CreativesForm>({
		// data is loaded before the modal opens: applied once, never overwritten by a background refetch
		defaultValues: toCreativesForm(data.creatives),
	});

	const saveMutation = useMutation({
		mutationFn: (form: CreativesForm) => saveSpectacleCreatives(spectacleId, toSaveCreativesBody(form)),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["shows", "spectacles", spectacleId] });
			closeModal();
		},
	});

	function closeModal() {
		navigate({ to: returnTo, replace: true, resetScroll: false });
	}

	const onSubmit: SubmitHandler<CreativesForm> = (form) => saveMutation.mutate(form);

	return (
		<FormProvider {...methods}>
			<form onSubmit={methods.handleSubmit(onSubmit)}>
				<Modal
					className="form dialog-extralarge single-panel"
					isOpen={true}
					onClose={closeModal}
					hasCloseBtn={true}
				>
					<div className="dialog-header">
						<h2 id="dialog-title">Équipe artistique</h2>
					</div>
					<div className="dialog-body">
						<CreativesFormComponent />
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
