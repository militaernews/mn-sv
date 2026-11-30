<script lang="ts">
	import { onMount } from 'svelte';
	import { readyTelegramWebApp, expandTelegramWebApp } from '#mix/utils/telegram';

	let { children } = $props();

	onMount(() => {
		// Initialize Telegram Web App
		readyTelegramWebApp();
		expandTelegramWebApp();
	});
</script>

<div
	class="flex min-h-full w-full flex-1 items-center justify-center bg-base-100 p-4 text-base-content"
	style="font-family:'HP Simplified'"
>
	<div class="flex w-full flex-col sm:w-3xl">
		{@render children()}
	</div>
</div>
