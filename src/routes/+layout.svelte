<script lang="ts">
import '../app.css';
import { onMount } from 'svelte';
import Topbar from '#lib/components/ui/Topbar.svelte';
import { invalidate } from '$app/navigation';
import type { LayoutProps } from './$types';

const { children, data }: LayoutProps = $props();

onMount(() => {
	let timer: number;
	let refreshing: Promise<void> | undefined;
	let disposed = false;

	function schedule() {
		if (disposed) return;
		window.clearTimeout(timer);
		const interval = Math.max(60_000, data.weather.current.interval * 1000);
		timer = window.setTimeout(refresh, interval - (Date.now() % interval));
	}

	function refresh() {
		if (document.hidden || !navigator.onLine || refreshing) return;
		refreshing = invalidate('data:weather').finally(() => {
			refreshing = undefined;
			schedule();
		});
	}

	schedule();
	window.addEventListener('online', refresh);
	document.addEventListener('visibilitychange', refresh);
	return () => {
		disposed = true;
		window.clearTimeout(timer);
		window.removeEventListener('online', refresh);
		document.removeEventListener('visibilitychange', refresh);
	};
});
</script>

<Topbar weather={data.weather} />

<main>
	{@render children()}
</main>
