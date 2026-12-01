<script lang="ts">
	import AppTheme from '#lib/AppTheme.svelte';

	let { children } = $props();
</script>

<!-- Same shell, theme and column as the other tools. The root layout already
     tells Telegram the WebApp is ready, so Newsmix needs no extra setup. -->
<AppTheme>
	<main class="mx-auto flex w-full max-w-3xl min-w-0 flex-col px-4 py-6 sm:px-6">
		{@render children()}
	</main>
</AppTheme>
