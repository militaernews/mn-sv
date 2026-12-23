<script lang="ts">
	/** Back to the list a detail page belongs to. Somebody who came from there finds it as it
	 *  was, with search and filters. */
	import type { Snippet } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import IconArrowLeft from '~icons/lucide/arrow-left';

	let { href, children }: { href: string; children: Snippet } = $props();

	let cameFromList = $state(false);
	afterNavigate(({ from }) => {
		if (from) cameFromList = from.url.pathname === href;
	});
	function back(event: MouseEvent) {
		if (!cameFromList || event.metaKey || event.ctrlKey || event.shiftKey) return;
		event.preventDefault();
		history.back();
	}
</script>

<a class="admin-link mb-1" {href} onclick={back}>
	<IconArrowLeft class="size-4" aria-hidden="true" />
	{@render children()}
</a>
