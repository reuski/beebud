type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

export function cachedJson<T>(ttl: number, parse: (raw: unknown) => T) {
	const cache = new Map<string, { value: T; expires: number }>();
	const pending = new Map<string, Promise<T>>();
	const retryAt = new Map<string, number>();

	async function refresh(fetcher: Fetcher, url: string) {
		const response = await fetcher(url, { signal: AbortSignal.timeout(8000) });
		if (response.status === 429) {
			const seconds = Number(response.headers.get('retry-after')) || 60;
			retryAt.set(url, Date.now() + Math.min(Math.max(seconds, 60), 1800) * 1000);
		}
		if (!response.ok) throw new Error('Weather API failed');
		const value = parse(await response.json());
		cache.set(url, { value, expires: Date.now() + ttl });
		return value;
	}

	return async (fetcher: Fetcher, url: string): Promise<T> => {
		const hit = cache.get(url);
		const now = Date.now();
		if (hit && now < hit.expires) return hit.value;
		if (now < (retryAt.get(url) ?? 0)) {
			if (hit && now < hit.expires + ttl) return hit.value;
			throw new Error('Weather API failed');
		}
		retryAt.delete(url);
		const active = pending.get(url);
		if (active) return active;
		const request = refresh(fetcher, url).finally(() => pending.delete(url));
		pending.set(url, request);
		return request;
	};
}
