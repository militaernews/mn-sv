<script lang="ts">
	import { onMount } from 'svelte';
	import AppTheme from '#lib/AppTheme.svelte';
	import { readyTelegramWebApp, expandTelegramWebApp } from '#mix/utils/telegram';

	let { children } = $props();

	onMount(() => {
		readyTelegramWebApp();
		expandTelegramWebApp();
	});
</script>

<!-- Same shell, theme and column as the other tools: content starts at the top
     instead of floating in the middle of the screen. -->
<AppTheme>
	<main class="mx-auto flex w-full max-w-3xl min-w-0 flex-col px-4 py-6 sm:px-6">
		{@render children()}
	</main>
</AppTheme>
