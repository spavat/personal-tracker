import type { MusicGenre } from "@personal-tracker/shared/music";

import { useSuspenseQuery } from "@tanstack/react-query";
import { Outlet, useLocation, useNavigate } from "@tanstack/react-router";

import { genresQuery } from "../api";

// The tree: each genre without parent (by name, as listed), followed by its children
function genreTree(genres: MusicGenre[]) {
	return genres
		.filter(({ parentId }) => !parentId)
		.map((root) => ({ root, children: genres.filter(({ parentId }) => parentId === root.id) }));
}

export default function GenreList() {
	const navigate = useNavigate();
	const location = useLocation();

	const { data: genres } = useSuspenseQuery(genresQuery());
	const tree = genreTree(genres);

	function open(to: "/music/genres/edit/$id" | "/music/genres/delete/$id", id: string) {
		navigate({
			to,
			params: { id },
			search: { returnTo: location.pathname },
			replace: true,
			resetScroll: false,
			mask: { to: "/music/genres" },
		});
	}

	function row(genre: MusicGenre, className: string) {
		return (
			<tr key={genre.id} className={className}>
				<td className="cell-text">{genre.name}</td>
				<td className="cell-number" data-label="Albums">
					{genre.albumsCount}
				</td>
				<td data-label="Actions">
					<button type="button" title="Modifier" onClick={() => open("/music/genres/edit/$id", genre.id)}>
						<i className="fa-regular fa-pen-to-square"></i>
					</button>
					&nbsp;
					<button type="button" title="Supprimer" onClick={() => open("/music/genres/delete/$id", genre.id)}>
						<i className="fa-regular fa-trash-can"></i>
					</button>
				</td>
			</tr>
		);
	}

	return (
		<>
			<table className="list genres alternate responsive">
				<thead>
					<tr>
						<th className="cell-text">Genre</th>
						<th className="cell-number">Albums</th>
						<th>Actions</th>
					</tr>
				</thead>
				<tbody>
					{genres.length === 0 && (
						<tr>
							<td colSpan={3}>Aucun genre.</td>
						</tr>
					)}
					{tree.flatMap(({ root, children }) => [
						row(root, "genre-root"),
						...children.map((child) => row(child, "genre-child")),
					])}
				</tbody>
			</table>

			<div className="fab-container">
				<button
					type="button"
					className="fab-main"
					title="Ajouter un genre"
					onClick={() =>
						navigate({
							to: "/music/genres/add",
							search: { returnTo: location.pathname },
							replace: true,
							resetScroll: false,
							mask: { to: "/music/genres" },
						})
					}
				>
					<div className="pulse"></div>
					<div className="heart-line" aria-hidden="true">
						<i className="fa-solid fa-plus"></i>
					</div>
				</button>
			</div>

			<Outlet />
		</>
	);
}
