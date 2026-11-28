<script lang="ts">
	import IconSettings from '~icons/lucide/settings';
	import IconInfo from '~icons/lucide/info';
	let { isMobile }: { isMobile: boolean } = $props();
</script>

<div
	class="pointer-events-auto absolute top-0 right-0 z-10 flex items-center gap-2 rounded-bl-lg bg-[#06142a] px-3 py-2 text-lg font-semibold"
	style:font-family="'HP Simplified', sans-serif"
>
	<a href="/about" aria-label="About" class="link link-hover">
		<span style="color:#00ff00">Militär</span><span class="text-white">News</span>
	</a>
	<a href="/settings" aria-label="Settings" class="link link-hover"><IconSettings /></a>
	<a href="/about" aria-label="About" class="link link-hover sm:hidden"><IconInfo /></a>
</div>

{#if !isMobile}
	<div
		class="pointer-events-none absolute bottom-0 left-0 z-10 rounded-tr-lg bg-[#06142a] px-3 py-2 text-lg font-semibold"
		style:font-family="'HP Simplified', sans-serif"
	>
		<span style="color:#00ff00">Militär</span><span class="text-white">News</span>
	</div>
{/if}
