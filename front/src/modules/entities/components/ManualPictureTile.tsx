import { useEffect, useRef, useState } from "react";

import ImageCropper from "../../../components/form/ImageCropper";
import { API_BASE_URL } from "../../../config";

function readFile(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = (e) => resolve(e.target?.result as string);
		reader.onerror = reject;
		reader.readAsDataURL(file);
	});
}

// the server gives a path (/images/entity/:id), a new portrait is a URL or a data URI
const pictureSrc = (picture: string) => (picture.startsWith("/") ? `${API_BASE_URL}${picture}` : picture);

// a portrait is square (a Deezer picture) or 2:3 (a photo)
const PORTRAIT_ASPECTS = [
	{ label: "1:1", value: 1 },
	{ label: "2:3", value: 2 / 3 },
];

const imageOf = (files: FileList | undefined | null) =>
	Array.from(files ?? []).find((file) => file.type.startsWith("image/"));

type ManualPictureTileProps = {
	// the server's URL, an image URL or a data URI; empty: none
	value: string;
	// the row's portrait is this one
	picked: boolean;
	onPick: () => void;
	// a new picture (picked at once), or "" (removed)
	onChange: (value: string) => void;
	// true while an image is being cropped: the row waits for it
	onCroppingChange: (cropping: boolean) => void;
};

/**
 * The portrait set by hand, as one more suggestion: an image dropped on the tile, pasted while it has the focus (each
 * row has its own tile: a paste anywhere would reach them all), picked from the files or given as a URL, cropped
 * square.
 */
export default function ManualPictureTile({
	value,
	picked,
	onPick,
	onChange,
	onCroppingChange,
}: ManualPictureTileProps) {
	// image being cropped: blob: of a file, or the URL typed
	const [cropSrc, setCropSrc] = useState<string | null>(null);
	const [isDragOver, setIsDragOver] = useState(false);
	// a file still being cropped when the row goes: its blob: URL is released
	const cropSrcRef = useRef<string | null>(null);
	useEffect(
		() => () => {
			if (cropSrcRef.current?.startsWith("blob:")) URL.revokeObjectURL(cropSrcRef.current);
		},
		[],
	);

	function changeCropSrc(src: string | null) {
		if (cropSrcRef.current?.startsWith("blob:")) URL.revokeObjectURL(cropSrcRef.current);
		cropSrcRef.current = src;
		setCropSrc(src);
		onCroppingChange(src !== null);
	}
	function take(file: File | undefined) {
		if (file) changeCropSrc(URL.createObjectURL(file));
	}

	if (cropSrc) {
		return (
			<div className="candidate manual cropping">
				<ImageCropper
					src={cropSrc}
					aspect={1}
					aspectChoices={PORTRAIT_ASPECTS}
					onCancel={() => changeCropSrc(null)}
					onConfirm={async (file) => {
						onChange(await readFile(file));
						changeCropSrc(null);
					}}
				/>
			</div>
		);
	}

	const isUrl = /^https?:\/\//.test(value.trim());

	return (
		<div
			className={`candidate manual ${picked ? "picked" : ""} ${isDragOver ? "drag-over" : ""}`}
			// focusable: a paste reaches the focused tile only
			tabIndex={0}
			title={value && !picked ? "Choisir" : undefined}
			onClick={() => value && onPick()}
			onPaste={(e) => {
				const image = imageOf(e.clipboardData.files);
				if (image) {
					e.preventDefault();
					take(image);
				}
			}}
			onDragOver={(e) => {
				e.preventDefault();
				setIsDragOver(true);
			}}
			onDragLeave={() => setIsDragOver(false)}
			onDrop={(e) => {
				e.preventDefault();
				setIsDragOver(false);
				take(imageOf(e.dataTransfer.files));
			}}
		>
			{value ? (
				<img src={pictureSrc(value)} alt="Portrait" />
			) : (
				<span className="manual-placeholder">
					<i className="fa-solid fa-file-import"></i>
				</span>
			)}
			<span className="candidate-name">Image</span>
			<span className="smalltext">
				Déposer, coller ou{" "}
				<label onClick={(e) => e.stopPropagation()}>
					parcourir
					<input
						type="file"
						accept="image/*"
						aria-label="Fichier image"
						onChange={(e) => {
							take(imageOf(e.target.files));
							// lets the same file be picked again
							e.target.value = "";
						}}
					/>
				</label>
			</span>
			<input
				type="text"
				value={value}
				onChange={(e) => onChange(e.target.value)}
				onClick={(e) => e.stopPropagation()}
				placeholder="ou https://…"
				aria-label="URL de l'image"
				autoComplete="off"
			/>
			{value && (
				<span className="manual-actions">
					{isUrl && (
						<button
							type="button"
							onClick={(e) => {
								e.stopPropagation();
								changeCropSrc(value.trim());
							}}
						>
							Recadrer
						</button>
					)}
					<button
						type="button"
						title="Retirer l'image"
						onClick={(e) => {
							e.stopPropagation();
							onChange("");
						}}
					>
						<i className="fa-regular fa-trash-can"></i>
					</button>
				</span>
			)}
		</div>
	);
}
