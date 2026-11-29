<script lang="ts">
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	const status = $derived(page.status);
	const message = $derived(page.error?.message ?? '');
</script>

<svelte:head><title>{status} · MilitärNews</title></svelte:head>

{#key localeState.value}
	<main class="mx-auto max-w-lg px-4 py-20">
		<div class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-8 text-center shadow-sm">
			<strong class="block text-5xl font-extrabold text-[var(--accent)]">{status}</strong>
			<h1 class="mt-3 text-xl font-extrabold text-[var(--strong)]">{s('errorTitle')}</h1>
			<p class="mt-2 text-sm text-[var(--muted)]">{message}</p>
			<div class="mt-6 flex flex-wrap justify-center gap-3">
				<a href="/" class="btn btn-primary btn-sm">{s('navHome')}</a>
				<a href="/about" class="btn btn-outline btn-sm">{s('navAbout')}</a>
			</div>
		</div>
	</main>
{/key}
