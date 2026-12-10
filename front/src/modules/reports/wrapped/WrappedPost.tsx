import type { ReactNode } from "react";

import { useRef, useState } from "react";

import { useIsOwner } from "../../../hooks/use-is-owner";
import { downloadPost, POST_HEIGHT, POST_WIDTH } from "./WrappedPost.utils";

// A post drawn at its real size (shown scaled down), downloaded as a PNG of that size (by the owner only)
export default function WrappedPost({ fileName, children }: { fileName: string; children: ReactNode }) {
	const isOwner = useIsOwner();
	const postRef = useRef<HTMLDivElement>(null);
	const [isExporting, setIsExporting] = useState(false);

	async function download() {
		setIsExporting(true);
		try {
			await downloadPost(postRef.current!, fileName);
		} finally {
			setIsExporting(false);
		}
	}

	return (
		<figure className="wrapped-post-frame">
			<div className="wrapped-post-preview">
				<div
					ref={postRef}
					className="wrapped-post"
					data-file-name={fileName}
					style={{ width: POST_WIDTH, height: POST_HEIGHT }}
				>
					{children}
				</div>
			</div>
			{isOwner && (
				<figcaption>
					<button type="button" onClick={download} disabled={isExporting}>
						<i className="fa-solid fa-download"></i> Télécharger
					</button>
				</figcaption>
			)}
		</figure>
	);
}
