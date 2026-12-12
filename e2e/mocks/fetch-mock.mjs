// Preloaded in the e2e server (see playwright.config.ts): replaces the external calls made with the global fetch
// (Youtube, RSS feeds, gopodder, france.tv, Open Library, images) by the fixtures in ./responses, so the tests never hit the network.
// Any external URL missing from ROUTES throws, so a forgotten mock is visible in the server logs.
import { readFileSync } from "node:fs";

const HTML = "text/html; charset=utf-8";
const XML = "application/xml; charset=utf-8";
const SVG = "image/svg+xml";

const MOCK_TUBE = "UCmocktube00000000000001";
const NEW_CHANNEL = "UCnewchannel000000000001";

const ROUTES = {
	// Youtube channels (the server uses both www and non-www URLs)
	[`https://www.youtube.com/channel/${MOCK_TUBE}`]: ["youtube-channel-mocktube.html", HTML],
	[`https://youtube.com/channel/${MOCK_TUBE}`]: ["youtube-channel-mocktube.html", HTML],
	[`https://www.youtube.com/channel/${NEW_CHANNEL}`]: ["youtube-channel-newchannel.html", HTML],
	[`https://youtube.com/channel/${NEW_CHANNEL}`]: ["youtube-channel-newchannel.html", HTML],
	// Youtube videos
	"https://www.youtube.com/watch?v=vid00000006": ["youtube-watch-vid00000006.html", HTML],
	"https://www.youtube.com/watch?v=newvideo001": ["youtube-watch-newvideo001.html", HTML],
	// Youtube channel feed: playlist "UULF" + channel id without "UC" (videos without shorts)
	[`https://www.youtube.com/feeds/videos.xml?playlist_id=UULF${MOCK_TUBE.substring(2)}`]: [
		"youtube-feed-mocktube.xml",
		XML,
	],
	// YouTube Data API (YOUTUBE_API_KEY set in playwright.config.ts): the uploads of Mock Tube, whatever the query
	"https://www.googleapis.com/youtube/v3/playlistItems": ["youtube-api-playlist-items.json", "application/json"],
	"https://www.googleapis.com/youtube/v3/videos": ["youtube-api-videos.json", "application/json"],
	// Podcasts
	"https://feeds.example.com/mock-podcast.xml": ["podcast-mock.xml", XML],
	"https://feeds.example.com/second-podcast.xml": ["podcast-second.xml", XML],
	"https://feeds.example.com/third-podcast.xml": ["podcast-third.xml", XML],
	// gopodder (GOPODDER_URL set in playwright.config.ts)
	"https://gopodder.example.com/api/2/episodes/tracker.json": ["gopodder-episodes.json", "application/json"],
	// france.tv
	"https://www.france.tv/sport/cyclisme/tour-de-france/7000001-etape-15.html": ["francetv-etape-15.html", HTML],
	// Open Library (book lookup): the searches match on the path, whatever the title, the author or the work key
	"https://openlibrary.org/search.json": ["openlibrary-search.json", "application/json"],
	"https://openlibrary.org/isbn/9782070388523.json": ["openlibrary-edition-folio.json", "application/json"],
	"https://openlibrary.org/works/OL102749W/editions.json": ["openlibrary-editions.json", "application/json"],
	// an unknown ISBN
	"https://openlibrary.org/isbn/9799999999990.json": [null, HTML, 404],
	// Deezer (an entity's portrait suggestions): whatever the name searched
	"https://api.deezer.com/search/artist": ["deezer-search-artist.json", "application/json"],
	// Images
	"https://images.example.com/mocktube-profile.svg": ["profile.svg", SVG],
	"https://images.example.com/mocktube-banner.svg": ["banner.svg", SVG],
	"https://images.example.com/newchannel-profile.svg": ["profile.svg", SVG],
	"https://images.example.com/newchannel-banner.svg": ["banner.svg", SVG],
	"https://images.example.com/podcast-cover.svg": ["profile.svg", SVG],
	"https://images.example.com/episode-cover.svg": ["profile.svg", SVG],
	// the covers of the Youtube videos (i.ytimg.com/vi/<videoId>/mqdefault.jpg)
	...Object.fromEntries(
		["vid00000001", "vid00000002", "vid00000003", "vid00000004", "vid00000005", "vid00000006", "newvideo001"].map(
			(videoId) => [`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`, ["profile.svg", SVG]],
		),
	),
	"https://images.example.com/book-cover.svg": ["profile.svg", SVG],
	// the picture of the Deezer artist found
	"https://cdn-images.dzcdn.net/images/artist/e2e0carroll/1000x1000-000000-80-0-0.jpg": ["profile.svg", SVG],
};

const realFetch = globalThis.fetch;

globalThis.fetch = async (input, init) => {
	const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
	const { hostname } = new URL(url);
	if (hostname === "localhost" || hostname === "127.0.0.1") {
		return realFetch(input, init);
	}

	// gopodder episode actions: the `since` query changes with the sync state, match the path only
	const { origin, pathname } = new URL(url);
	const route = ROUTES[url] ?? ROUTES[`${origin}${pathname}`];
	if (!route) {
		console.error(`[fetch-mock] Unmocked external request: ${url}`);
		throw new Error(`Unmocked external request: ${url}`);
	}
	// [fixture file (none: empty body), content type, status (200 by default)]
	const [file, contentType, status = 200] = route;
	const body = file ? readFileSync(new URL(`./responses/${file}`, import.meta.url)) : "";
	return new Response(body, { status, headers: { "content-type": contentType } });
};
