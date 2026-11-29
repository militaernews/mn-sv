<script lang="ts">
	// @ts-nocheck - migrated from the standalone Newsmix app.
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import AppGate from '#lib/AppGate.svelte';
	import { readyTelegramWebApp, expandTelegramWebApp } from '#mix/utils/telegram';

	let { children } = $props();

	const PUBLIC = [
		'/newsmix/auth/login',
		'/newsmix/auth/callback',
		'/newsmix/auth/webapp',
		'/newsmix/auth/mock',
		'/newsmix/privacy-policy',
		'/newsmix/terms-of-service',
		'/newsmix/contact',
		'/newsmix/webapp'
	];
	const gated = $derived(
		!PUBLIC.some((base) => page.url.pathname === base || page.url.pathname.startsWith(`${base}/`))
	);

	onMount(() => {
		// Initialize Telegram Web App
		readyTelegramWebApp();
		expandTelegramWebApp();
	});
</script>

<div
	class="flex min-h-dvh w-dvw items-center justify-center bg-base-100 p-4 text-base-content"
	style="font-family:'HP Simplified'"
>
	<div class="flex w-full flex-col sm:w-3xl">
		{#if gated}
			<AppGate app="newsmix">
				{@render children()}
			</AppGate>
		{:else}
			{@render children()}
		{/if}
	</div>
</div>
