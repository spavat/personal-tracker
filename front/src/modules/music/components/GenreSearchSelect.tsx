import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import SearchSelect from "../../../components/form/SearchSelect";
import { genresQuery, saveGenre } from "../api";

type GenreSearchSelectProps = {
	value: string;
	onChange: (genreId: string) => void;
	initialSearch?: string;
	"aria-label"?: string;
};

// Picks a genre (its parent shown after it), or creates it without parent from the name typed
export default function GenreSearchSelect({ value, onChange, ...props }: GenreSearchSelectProps) {
	const queryClient = useQueryClient();
	const { data: genres = [] } = useQuery(genresQuery());
	const names = new Map(genres.map(({ id, name }) => [id, name]));

	const createMutation = useMutation({
		mutationFn: (name: string) => saveGenre({ name, parentId: null }),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["music", "genres"] }),
	});

	return (
		<SearchSelect
			items={genres.map(({ id, name, parentId }) => ({
				id,
				name,
				otherName: parentId ? names.get(parentId) : null,
			}))}
			value={value || null}
			onChange={(id) => onChange(id ?? "")}
			onCreate={(name) => createMutation.mutateAsync(name)}
			createLabel={(name) => `Créer le genre « ${name} »`}
			emptyLabel="Aucun genre"
			clearTitle="Effacer"
			{...props}
		/>
	);
}
