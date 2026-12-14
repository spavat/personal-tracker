// Pages an anonymous visitor may open; everything else redirects to the home page.
// Must match the routes flagged `config: { public: true }` on the server.
// Ids are uuids only, so /add, /edit/… and /delete/… pages stay private.
const PUBLIC_PATHS = [
	/^\/$/,
	/^\/login$/,
	/^\/shows(\/(history|performances|spectacles|works|places))?$/,
	/^\/shows\/history\/\d+$/,
	/^\/shows\/(performances|spectacles|places)\/[0-9a-f-]{36}$/,
	/^\/broadcast(\/(history|list|stats))?$/,
	/^\/broadcast\/history\/\d{4}-\d{2}$/,
	/^\/broadcast\/stats\/\d{4}$/,
	/^\/broadcast\/[0-9a-f-]{36}$/,
	/^\/music(\/(history|list|stats))?$/,
	/^\/music\/(history|list)\/\d{4}-\d{2}$/,
	/^\/music\/stats\/\d{4}$/,
	/^\/music\/album\/[0-9a-f-]{36}$/,
	/^\/book(\/(history|list|series))?$/,
	/^\/book\/history\/\d{4}$/,
	/^\/book\/(book|series)\/[0-9a-f-]{36}$/,
	/^\/comic(\/(history|list|series))?$/,
	/^\/comic\/history\/\d{4}$/,
	/^\/comic\/(work|series)\/[0-9a-f-]{36}$/,
	/^\/game(\/(history|list))?$/,
	/^\/game\/history\/\d{4}$/,
	/^\/game\/details\/[0-9a-f-]{36}$/,
	/^\/entities$/,
	/^\/entities\/[0-9a-f-]{36}$/,
	/^\/reports(\/wrapped)?$/,
	/^\/reports\/wrapped\/\d{4}$/,
];

export function isPublicPath(pathname: string) {
	return PUBLIC_PATHS.some((path) => path.test(pathname));
}
