import type { EntityKind } from "@personal-tracker/shared/entity";

import { useQuery } from "@tanstack/react-query";
import { useFormContext } from "react-hook-form";

import SharedCreditRows, { type CreditDetails, type CreditRole } from "../../../components/entities/CreditRows";
import { creditLabelsQuery } from "../api";

// The <datalist> of the labels already given, suggested by every label input
const LABELS_LIST_ID = "broadcast-credit-labels";

// A credit row of a form: the entity picked (or created) of its kind, its role, the name given when it differs,
// what it does there (free text)
export interface CreditInput {
	entityId: string;
	kind: EntityKind;
	role: string;
	creditedAs: string;
	label: string;
}

function LabelInput({ path, rowLabel }: { path: string; rowLabel: string }) {
	const { register } = useFormContext();
	return (
		<input
			type="text"
			className="flex"
			{...register(`${path}.label`)}
			list={LABELS_LIST_ID}
			maxLength={100}
			placeholder="Détail du rôle (DJ, chroniqueur…)"
			aria-label={`${rowLabel} : détail du rôle`}
		/>
	);
}

const DETAILS: CreditDetails = {
	fields: ["label"],
	render: (path, rowLabel) => <LabelInput path={path} rowLabel={rowLabel} />,
};

// The credits of a program or an episode, in order
export default function CreditRows({ name, roles, label }: { name: string; roles: Array<CreditRole>; label: string }) {
	const { data: labels = [] } = useQuery(creditLabelsQuery());

	return (
		<>
			<datalist id={LABELS_LIST_ID}>
				{labels.map((creditLabel) => (
					<option key={creditLabel} value={creditLabel} />
				))}
			</datalist>
			<SharedCreditRows name={name} label={label} roles={roles} details={DETAILS} />
		</>
	);
}
