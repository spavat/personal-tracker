// The sites an outside URL is named after, by host (its subdomains included: fr.wikipedia.org); a site without icon
// shows its name only
const SITES: Array<{ host: string; label: string; icon?: string }> = [
	{ host: "wikipedia.org", label: "Wikipedia", icon: "fa-brands fa-wikipedia-w" },
	{ host: "instagram.com", label: "Instagram", icon: "fa-brands fa-instagram" },
	{ host: "tiktok.com", label: "TikTok", icon: "fa-brands fa-tiktok" },
	{ host: "youtube.com", label: "YouTube", icon: "fa-brands fa-youtube" },
	{ host: "x.com", label: "X", icon: "fa-brands fa-x-twitter" },
	{ host: "twitter.com", label: "X", icon: "fa-brands fa-x-twitter" },
	{ host: "bsky.app", label: "Bluesky", icon: "fa-brands fa-bluesky" },
	{ host: "threads.net", label: "Threads", icon: "fa-brands fa-threads" },
	{ host: "facebook.com", label: "Facebook", icon: "fa-brands fa-facebook" },
	{ host: "twitch.tv", label: "Twitch", icon: "fa-brands fa-twitch" },
	{ host: "spotify.com", label: "Spotify", icon: "fa-brands fa-spotify" },
	{ host: "deezer.com", label: "Deezer", icon: "fa-brands fa-deezer" },
	{ host: "discogs.com", label: "Discogs", icon: "fa-solid fa-record-vinyl" },
	{ host: "bandcamp.com", label: "Bandcamp", icon: "fa-brands fa-bandcamp" },
	{ host: "soundcloud.com", label: "SoundCloud", icon: "fa-brands fa-soundcloud" },
	{ host: "imdb.com", label: "IMDb", icon: "fa-brands fa-imdb" },
	{ host: "linkedin.com", label: "LinkedIn", icon: "fa-brands fa-linkedin" },
	{ host: "manga-news.com", label: "Manga-News", icon: "fa-solid fa-book" },
	{ host: "mangaplus.shueisha.co.jp", label: "MangaPlus", icon: "fa-solid fa-book" },
	{ host: "manga-nova.com", label: "Manga-Nova", icon: "fa-solid fa-book" },
	{ host: "bedetheque.com", label: "Bedetheque", icon: "fa-solid fa-book" },
	{ host: "fmteam.fr", label: "FM Team", icon: "fa-solid fa-book" },
];

// The name and icon of a URL's site: a known site, or its host ("https://www.zola.fr/…" → "zola.fr")
export function siteOf(url: string) {
	const host = URL.parse(url)?.hostname.replace(/^www\./, "") ?? url;
	const site = SITES.find((s) => host === s.host || host.endsWith(`.${s.host}`));
	return site ?? { label: host, icon: "fa-solid fa-globe" };
}
