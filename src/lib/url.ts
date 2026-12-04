/**
 * Writes view settings (sort, filters, tab) into the address bar without navigating, so reload,
 * "back" and shared links show the same view. Keeps SvelteKit's history state untouched.
 */
export function setQuery(
	values: Record<string, string | null | undefined>,
	defaults: Record<string, string> = {}
) {
	const url = new URL(location.href);
	for (const [key, value] of Object.entries(values)) {
		if (value && value !== defaults[key]) url.searchParams.set(key, value);
		else url.searchParams.delete(key);
	}
	if (url.search !== location.search) history.replaceState(history.state, '', url);
}
