import type { MusicAlbum } from "@personal-tracker/shared/music";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import SearchSelect from "../../../components/form/SearchSelect";
import { albumLabel } from "../album-label";
import { albumsSearchQuery } from "../api";

type AlbumSearchSelectProps = {
	value: MusicAlbum | null;
	onChange: (album: MusicAlbum | null) => void;
	"aria-label"?: string;
	inputRef?: (input: HTMLInputElement | null) => void;
};

// Picks an album already listened to, searched by the server (title or artist)
export default function AlbumSearchSelect({ value, onChange, ...props }: AlbumSearchSelectProps) {
	const [search, setSearch] = useState("");
	const { data = [] } = useQuery({ ...albumsSearchQuery(search.trim()), enabled: search.trim() !== "" });
	// the selected album stays an item, even when the search doesn't find it
	const albums = value && !data.some(({ id }) => id === value.id) ? [value, ...data] : data;

	return (
		<SearchSelect
			items={albums.map((album) => ({
				id: album.id,
				name: albumLabel(album),
				otherName: album.releaseDate?.substring(0, 4),
			}))}
			value={value?.id}
			onChange={(id) => onChange(albums.find((album) => album.id === id) ?? null)}
			onSearchChange={setSearch}
			placeholder="Titre ou artiste"
			emptyLabel="Aucun album trouvé"
			clearTitle="Effacer"
			{...props}
		/>
	);
}
