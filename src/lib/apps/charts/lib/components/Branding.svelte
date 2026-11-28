<script lang="ts">
	import IconSettings from '~icons/lucide/settings';
	import IconInfo from '~icons/lucide/info';
	let { isMobile }: { isMobile: boolean } = $props();
</script>

<!-- The chart export background is always navy, so these stay light in both themes. -->
<div
	class="pointer-events-auto absolute top-0 right-0 z-10 flex items-center gap-2 px-3 py-2 text-xl font-semibold text-[#9be7ff]"
>
	<a href="/about" aria-label="About" class="brand-name link link-hover">MilitärNews</a>
	<a href="/settings" aria-label="Settings" class="link link-hover"><IconSettings /></a>
	<a href="/about" aria-label="About" class="link link-hover sm:hidden"><IconInfo /></a>
</div>

{#if !isMobile}
	<div
		class="pointer-events-none absolute bottom-0 left-0 z-10 px-3 py-2 text-xl font-semibold text-[#9be7ff]"
	>
		<span class="brand-name">MilitärNews</span>
	</div>
{/if}
