import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// otherName: also matched by the search, shown after the name (an entity's real name)
export type SearchSelectItem<Id> = { id: Id; name: string; otherName?: string | null };

type SearchSelectProps<Id> = {
	items: Array<SearchSelectItem<Id>>;
	value?: Id | null;
	onChange: (id: Id | null, name: string) => void;
	// creates the item typed when none has exactly its name; resolves with the created item, then selected
	onCreate?: (name: string) => Promise<SearchSelectItem<Id>>;
	createLabel?: (name: string) => string;
	emptyLabel?: string;
	clearTitle?: string;
	placeholder?: string;
	// a name to look for (given by an outside source): shown while nothing is selected, typed in when focused
	initialSearch?: string;
	"aria-label"?: string;
	// also given the input: lets a form focus it (react-hook-form Controller's field.ref)
	inputRef?: (input: HTMLInputElement | null) => void;
	// the text searched, for items searched by the server
	onSearchChange?: (search: string) => void;
};

const normalize = (text: string) =>
	text
		.normalize("NFD")
		.replace(/\p{Diacritic}/gu, "")
		.toLowerCase();

// A text input filtering a list of items, to pick one or create it
export default function SearchSelect<Id>({
	items,
	value,
	onChange,
	onCreate,
	createLabel = (name) => `Créer « ${name} »`,
	emptyLabel = "Aucun résultat",
	clearTitle = "Effacer",
	placeholder,
	initialSearch,
	"aria-label": ariaLabel,
	inputRef: externalInputRef,
	onSearchChange,
}: SearchSelectProps<Id>) {
	const [search, setSearchState] = useState("");
	function setSearch(text: string) {
		setSearchState(text);
		onSearchChange?.(text);
	}
	const [isOpen, setIsOpen] = useState(false);
	const isCreatingRef = useRef(false);
	const [position, setPosition] = useState<{ top: number; left: number; width: number } | null>(null);
	const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
	const inputRef = useRef<HTMLInputElement>(null);

	// The input shows the selected item, or what the user is typing while the list is open.
	const selectedName = items.find((item) => item.id === value)?.name ?? "";
	const displayed = isOpen ? search : selectedName;

	// Track the input's viewport position so the results can be portaled to <body>,
	// escaping any scrollable ancestor that would otherwise clip them.
	useLayoutEffect(() => {
		if (!isOpen) {
			return;
		}
		function updatePosition() {
			const rect = inputRef.current?.getBoundingClientRect();
			if (rect) {
				setPosition({ top: rect.bottom, left: rect.left, width: rect.width });
			}
		}
		updatePosition();
		window.addEventListener("scroll", updatePosition, true);
		window.addEventListener("resize", updatePosition);
		return () => {
			window.removeEventListener("scroll", updatePosition, true);
			window.removeEventListener("resize", updatePosition);
		};
	}, [isOpen]);

	const trimmedSearch = search.trim();
	const normalizedSearch = normalize(trimmedSearch);
	const matches = items.filter((item) =>
		[item.name, item.otherName].some((name) => name && normalize(name).includes(normalizedSearch)),
	);
	const hasExactMatch = matches.some((item) => normalize(item.name) === normalizedSearch);
	const canCreate = onCreate !== undefined && trimmedSearch !== "" && !hasExactMatch;

	function selectItem(id: Id | null, name: string) {
		onChange(id, name);
		setSearch(name);
		setIsOpen(false);
		inputRef.current?.blur();
	}

	async function createItem() {
		if (!onCreate || !canCreate || isCreatingRef.current) {
			return;
		}
		isCreatingRef.current = true;
		try {
			const created = await onCreate(trimmedSearch);
			selectItem(created.id, created.name);
		} finally {
			isCreatingRef.current = false;
		}
	}

	return (
		// a div, not a span: `.form-field span:first-of-type` styles the field labels
		<div className="search-select">
			<input
				ref={(input) => {
					inputRef.current = input;
					externalInputRef?.(input);
				}}
				type="text"
				autoComplete="off"
				placeholder={initialSearch || placeholder}
				aria-label={ariaLabel}
				value={displayed}
				onFocus={(e) => {
					// start editing from the current name, else from the name to look for
					setSearch(selectedName || (value ? "" : (initialSearch ?? "")));
					// A <dialog> shown via showModal() renders in the browser's top layer, above
					// regular body content regardless of z-index — so portal into it when nested
					// inside one, instead of always targeting <body>.
					setPortalTarget(e.currentTarget.closest("dialog") ?? document.body);
					setIsOpen(true);
				}}
				onBlur={() => setIsOpen(false)}
				onChange={(e) => setSearch(e.target.value)}
				onKeyDown={(e) => {
					if (e.key === "Enter" && isOpen) {
						e.preventDefault();
						e.stopPropagation();
						if (matches.length > 0) {
							selectItem(matches[0].id, matches[0].name);
						} else {
							createItem();
						}
					}
				}}
			/>
			{displayed !== "" && (
				<button
					type="button"
					className="search-select-clear"
					tabIndex={-1}
					onMouseDown={(e) => e.preventDefault()}
					onClick={() => selectItem(null, "")}
					title={clearTitle}
				>
					<i className="fa-regular fa-circle-xmark"></i>
				</button>
			)}
			{isOpen &&
				position &&
				portalTarget &&
				createPortal(
					<div
						className="search-select-results"
						style={{ top: position.top, left: position.left, width: position.width }}
					>
						{canCreate && (
							<div
								className="search-select-item create"
								onMouseDown={(e) => e.preventDefault()}
								onClick={createItem}
							>
								<i className="fa-regular fa-plus"></i> {createLabel(trimmedSearch)}
							</div>
						)}
						{matches.map((item) => (
							<div
								key={String(item.id)}
								className={`search-select-item ${item.id === value ? "selected" : ""}`}
								onMouseDown={(e) => e.preventDefault()}
								onClick={() => selectItem(item.id, item.name)}
							>
								{item.name}
								{item.otherName && <span className="smalltext"> ({item.otherName})</span>}
							</div>
						))}
						{matches.length === 0 && !canCreate && <div className="search-select-empty">{emptyLabel}</div>}
					</div>,
					portalTarget,
				)}
		</div>
	);
}
