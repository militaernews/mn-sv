<script lang="ts">
	import IconExternal from '~icons/lucide/external-link';
	import IconSearch from '~icons/lucide/search';
	import IconUsers from '~icons/lucide/users-round';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	// Menu items of the OSINT Toolkit, in the same order as the source site.
	const PAGES = [
		{ id: 'Twitter', label: 'Twitter' },
		{ id: 'TwitterMonitor', label: 'Twitter Monitoring' },
		{ id: 'Facebook', label: 'Facebook' },
		{ id: 'Instagram', label: 'Instagram et al' },
		{ id: 'GoogleBing', label: 'Google & Bing' },
		{ id: 'Youtube', label: 'YouTube et al' },
		{ id: 'G+Link', label: 'Google+ & LinkedIn' },
		{ id: 'Misc', label: 'Misc' },
		{ id: 'DocumentSearch', label: 'Document Search' },
		{ id: 'EmailUsername', label: 'Email & Username' },
		{ id: 'Bookmarks', label: 'Bookmarks' }
	];
	const PLATFORMS = [
		{ id: 'x', label: 'Twitter / X', scope: '(site:x.com OR site:twitter.com)' },
		{ id: 'facebook', label: 'Facebook', scope: 'site:facebook.com' },
		{ id: 'instagram', label: 'Instagram', scope: 'site:instagram.com' },
		{ id: 'web', label: 'Web', scope: '' }
	];
	const TOOLS = [
		{ name: 'AccountAnalysis', url: 'https://accountanalysis.app' },
		{ name: 'Botometer', url: 'https://botometer.osome.iu.edu' },
		{ name: 'Wayback Tweets', url: 'https://waybacktweets.streamlit.app' },
		{ name: 'Hashtagify', url: 'https://hashtagify.me' },
		{ name: 'FollowerWonk', url: 'https://followerwonk.com' },
		{ name: 'Tweet Tunnel', url: 'https://tweettunnel.com/reverse.php' }
	];

	let selected = $state('Twitter');
	let platform = $state('x');
	let query = $state('');
	let loaded = $state(false);
	const source = $derived(`https://one-plus.github.io/${selected}`);
	const scope = $derived(PLATFORMS.find((item) => item.id === platform)?.scope ?? '');

	function search() {
		const term = query.trim();
		if (!term) return;
		const url = `https://www.google.com/search?q=${encodeURIComponent(`${term} ${scope}`.trim())}`;
		window.open(url, '_blank', 'noopener');
	}
</script>

{#key localeState.value}
	<SeoHead title={s('socmedTitle')} description={s('socmedText')} path="/socmed" />

	<main class="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
		<a href="/" class="text-sm font-semibold text-[var(--muted)] hover:text-[var(--accent)]">
			← {s('navHome')}
		</a>
		<h1
			class="mt-5 flex items-center gap-3 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl"
		>
			<IconUsers class="size-8 text-[var(--accent)]" aria-hidden="true" />
			{s('socmedTitle')}
		</h1>
		<p class="mt-2 text-[var(--muted)]">{s('socmedText')}</p>

		<section class="mt-8 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
			<h2 class="text-lg font-extrabold text-[var(--strong)]">{s('socmedSearchTitle')}</h2>
			<p class="mt-1 text-sm text-[var(--muted)]">{s('socmedSearchText')}</p>
			<form
				class="mt-4 flex flex-col gap-2 sm:flex-row"
				onsubmit={(event) => {
					event.preventDefault();
					search();
				}}
			>
				<select
					bind:value={platform}
					class="select w-full rounded-full border-[var(--line)] bg-[var(--bg-2)] sm:w-48"
					aria-label="Platform"
				>
					{#each PLATFORMS as item (item.id)}
						<option value={item.id}>{item.label}</option>
					{/each}
				</select>
				<input
					bind:value={query}
					type="search"
					placeholder={s('socmedSearchPlaceholder')}
					class="input w-full rounded-full border-[var(--line)] bg-[var(--bg-2)]"
				/>
				<button
					type="submit"
					class="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-[var(--accent-ink)] transition hover:brightness-110"
				>
					<IconSearch class="size-4" aria-hidden="true" />
					{s('socmedSearch')}
				</button>
			</form>
			<div class="mt-3 flex flex-wrap gap-2 text-xs">
				{#each ['from:username', 'lang:en', 'filter:images', 'near:"Berlin"'] as dork (dork)}
					<button
						type="button"
						class="rounded-full border border-[var(--line)] px-3 py-1.5 font-mono text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
						onclick={() => (query = `${query} ${dork}`.trim())}
					>
						{dork}
					</button>
				{/each}
			</div>
		</section>

		<section class="mt-6">
			<div class="mb-3 flex flex-wrap items-center justify-between gap-3">
				<h2 class="text-lg font-extrabold text-[var(--strong)]">OSINT Toolkit</h2>
				<a
					href={source}
					target="_blank"
					rel="noopener noreferrer"
					class="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--accent)] hover:underline"
				>
					{s('socmedOpen')}
					<IconExternal class="size-4" aria-hidden="true" />
				</a>
			</div>
			<div class="mb-3 flex gap-2 overflow-x-auto pb-2" role="tablist" aria-label="Toolkit pages">
				{#each PAGES as page (page.id)}
					<button
						type="button"
						role="tab"
						aria-selected={selected === page.id}
						class="shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors {selected ===
						page.id
							? 'bg-[var(--accent)] text-[var(--accent-ink)]'
							: 'border border-[var(--line)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]'}"
						onclick={() => (selected = page.id)}
					>
						{page.label}
					</button>
				{/each}
			</div>
			<div class="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)]">
				{#if loaded}
					<iframe
						src={source}
						title="OSINT Toolkit — {selected}"
						class="h-[75vh] w-full"
						referrerpolicy="no-referrer"
						sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms"
					></iframe>
				{:else}
					<div class="flex min-h-64 flex-col items-center justify-center gap-4 p-8 text-center">
						<IconUsers class="size-10 text-[var(--accent)]" aria-hidden="true" />
						<p class="max-w-md text-sm text-[var(--muted)]">{s('socmedText')}</p>
						<button
							type="button"
							class="rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-[var(--accent-ink)] transition hover:brightness-110"
							onclick={() => (loaded = true)}
						>
							{s('socmedLoad')}
						</button>
					</div>
				{/if}
			</div>
		</section>

		<section class="mt-8 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
			<h2 class="text-lg font-extrabold text-[var(--strong)]">{s('socmedToolsTitle')}</h2>
			<p class="mt-1 text-sm text-[var(--muted)]">{s('socmedToolsText')}</p>
			<div class="mt-4 flex flex-wrap gap-2">
				{#each TOOLS as tool (tool.url)}
					<a
						href={tool.url}
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-3 py-1.5 text-sm font-semibold transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
					>
						{tool.name}
						<IconExternal class="size-3.5" aria-hidden="true" />
					</a>
				{/each}
			</div>
			<a
				href="https://github.com/rmdir-rp/OSINT-twitter-tools"
				target="_blank"
				rel="noopener noreferrer"
				class="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[var(--accent)] hover:underline"
			>
				{s('socmedSource')}
				<IconExternal class="size-4" aria-hidden="true" />
			</a>
		</section>

		<SiteFooter />
	</main>
{/key}
