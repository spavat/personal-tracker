import { Outlet, linkOptions } from "@tanstack/react-router";
import { useCallback, useMemo, useState } from "react";

import { DurationRanking } from "../../../charts/DurationRanking";
import PeriodSelector from "../../../components/display/PeriodSelector";
import { HeaderPortal } from "../../../components/layout/HeaderPortal";
import { useYearChanger } from "../../../hooks/use-year-changer";
import { getDurationString, monthName } from "../../../utils";
import { musicStats } from "../api";
import { MusicReleaseYear } from "../charts/MusicReleaseYear";
import { MusicYear } from "../charts/MusicYear";

const TOP_LIMIT = 15;

const artistLink = (entityId: string) => linkOptions({ to: "/entities/$entityId", params: { entityId } });

export default function Stats({ year }: { year: string }) {
	const [period, statsQuery, goPrevious, goNext, canGoPrevious, canGoNext] = useYearChanger({
		...musicStats,
		navigationIsDisabled: (period: string, delta: "previous" | "next") => {
			if (delta === "next" && period >= String(Temporal.Now.plainDateISO().year)) {
				return true;
			} else if (delta === "previous" && period <= "2024") {
				return true;
			}
			return false;
		},
		initialPeriod: year,
	});

	const [selectedGenre, setSelectedGenre] = useState<string>("");
	const [showAll, setShowAll] = useState(false);
	// stable, so the memoized genre chart is not redrawn on each selection
	const toggleSelectedGenre = useCallback((val: string) => setSelectedGenre((prev) => (val !== prev ? val : "")), []);

	const data = statsQuery.data;
	const genreDetails = data.genresDistribution.find((item) => item.name === selectedGenre);
	// memoized: a new array reference redraws the chart
	const genres = useMemo(
		() => (showAll ? data.genresDistribution : data.genresDistribution.slice(0, TOP_LIMIT)),
		[data.genresDistribution, showAll],
	);
	const artists = useMemo(
		() => (showAll ? genreDetails?.details : genreDetails?.details.slice(0, TOP_LIMIT)),
		[genreDetails, showAll],
	);
	const months = useMemo(
		() => data.monthsDistribution.map((m) => ({ ...m, name: monthName(Number(m.name.slice(5))) })),
		[data.monthsDistribution],
	);
	// every year between the oldest and the newest, so the axis is evenly spaced; the unknown year last
	const releaseYears = useMemo(() => {
		const byYear = new Map(data.releaseYearsDistribution.map((y) => [y.name, y]));
		const years = data.releaseYearsDistribution.map((y) => Number(y.name)).filter((y) => !Number.isNaN(y));
		const filled = [];
		for (let year = Math.min(...years); year <= Math.max(...years); year++) {
			const name = String(year);
			filled.push(byYear.get(name) ?? { name, key: name, duration: 0, details: [] });
		}
		const unknown = byYear.get("XXXX");
		return unknown ? [...filled, { ...unknown, name: "Inconnue" }] : filled;
	}, [data.releaseYearsDistribution]);

	return (
		<>
			<HeaderPortal>
				<PeriodSelector
					period={`Année ${period}`}
					goPrevious={goPrevious}
					goNext={goNext}
					canGoPrevious={canGoPrevious()}
					canGoNext={canGoNext()}
					type="year"
				/>
			</HeaderPortal>

			<div className="stats">
				<div className="headlines">
					<div className="metric">
						<span className="name">Moyenne par jour</span>
						<br />
						<span className="value">
							{/* under a minute per day: shown as 0, not left empty */}
							{getDurationString(data.averageDurationPerDay) || "0min"}
							{data.inProgress && <>*</>}
						</span>
						<br />
						<span className="info">(sur {data.nbDays} jours)</span>
					</div>

					<div className="metric">
						<span className="name">Total</span>
						<br />
						<span className="value">
							{getDurationString(data.totalDuration)}
							{data.inProgress && <>*</>}
						</span>
						<br />
						<span className="info">(sur {data.nbDays} jours)</span>
					</div>

					<div className="metric">
						<span className="name">Albums / EPs</span>
						<br />
						<span className="value">
							{data.nbListenings}
							{data.inProgress && <>*</>}
						</span>
						<br />
					</div>
				</div>

				<h3>Répartition par mois</h3>
				<MusicYear data={months} />
				<h3>
					Répartition par genres {selectedGenre ? `: (${selectedGenre})` : ""}{" "}
					<span>
						<label>
							<input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />{" "}
							Montrer tout
						</label>
					</span>
				</h3>
				<div className="stats-music-genre">
					<DurationRanking data={genres} setSelected={toggleSelectedGenre} />

					{selectedGenre && artists && <DurationRanking data={artists} linkOf={artistLink} />}
				</div>
				<h3>Répartition par années</h3>
				<MusicReleaseYear data={releaseYears} />
			</div>
			<Outlet />
		</>
	);
}
