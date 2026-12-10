import { useSuspenseQuery } from "@tanstack/react-query";

import { WidgetBoundary } from "../components/status/WidgetBoundary";
import CardBook from "../modules/book/components/CardBook";
import "../modules/game/module.css";
import CardProgram from "../modules/broadcast/components/CardProgram";
import CardWork from "../modules/comic/components/CardWork";
import "../modules/broadcast/module.css";
import CardGame from "../modules/game/components/CardGame";
import "../modules/book/module.css";
import { latestQuery } from "../modules/home/api";
import "../modules/comic/module.css";
import CardListening from "../modules/music/components/CardListening";
import "../modules/music/module.css";
import CardPerformance from "../modules/show/components/CardPerformance";
import "../modules/show/module.css";

// Home page of everyone; the owner also has MainDashboard (private data) on /dashboard
export default function PublicHome() {
	return (
		<div className="stats public-home">
			<p>Bienvenue sur Personal Tracker</p>
			<WidgetBoundary>
				<Latest />
			</WidgetBoundary>
		</div>
	);
}

// each section takes its module's class, for the module's card styles
function Latest() {
	const { data } = useSuspenseQuery(latestQuery);
	return (
		<>
			<section className="shows">
				<h2>Derniers spectacles</h2>
				<div className="grid">
					{data.show.map((performance) => (
						<CardPerformance key={performance.id} performance={performance} />
					))}
				</div>
			</section>

			<section className="broadcast">
				<h2>Derniers épisodes (Podcast / Vidéo)</h2>
				<div className="grid">
					{data.broadcast.map((program) => (
						<CardProgram key={program.id} program={program} />
					))}
				</div>
			</section>

			<section className="music">
				<h2>Dernières écoutes</h2>
				<div className="grid listenings">
					{data.music.map((listening) => (
						<CardListening key={listening.id} listening={listening} />
					))}
				</div>
			</section>

			<section className="comic">
				<h2>Dernières BD & mangas</h2>
				<div className="grid">
					{data.comic.map((work) => (
						<CardWork key={work.id} work={work} />
					))}
				</div>
			</section>

			<section className="book">
				<h2>Derniers livres</h2>
				<div className="grid">
					{data["book"].map((book) => (
						<CardBook key={book.id} book={book} />
					))}
				</div>
			</section>
			<section className="game">
				<h2>Derniers jeux</h2>
				<div className="grid">
					{data.game.map((game) => (
						<CardGame key={game.id} game={game} />
					))}
				</div>
			</section>
		</>
	);
}
