<script lang="ts">
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconSearch from '~icons/lucide/search';
	import IconUsers from '~icons/lucide/users-round';
	import IconExternal from '~icons/lucide/external-link';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { TOOLKIT } from '#lib/apps/socmed/toolkit.js';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	let query = $state('');
	let platform = $state('x');
	const PLATFORMS = [
		{ id: 'x', label: 'Twitter / X', scope: '(site:x.com OR site:twitter.com)' },
		{ id: 'facebook', label: 'Facebook', scope: 'site:facebook.com' },
		{ id: 'instagram', label: 'Instagram', scope: 'site:instagram.com' },
		{ id: 'web', label: 'Web', scope: '' }
	];
	const scope = $derived(PLATFORMS.find((item) => item.id === platform)?.scope ?? '');

	function search() {
		const term = query.trim();
		if (!term) return;
		const url = `https://www.google.com/search?q=${encodeURIComponent(`${term} ${scope}`.trim())}`;
		window.open(url, '_blank', 'noopener');
	}

	const pages = TOOLKIT.filter((page) => page.sections.length > 0);
</script>

{#key localeState.value}
	<SeoHead title={s('socmedTitle')} description={s('socmedText')} path="/socmed" />

	<main class="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
		<a href="/" class="text-sm font-semibold text-[var(--muted)] hover:text-[var(--accent)]">
			← {s('navHome')}
		</a>
		<h1
			class="mt-5 flex items-center gap-3 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl"
			style="font-family:var(--font-display)"
		>
			<img src="/img/socmed.svg" alt="" width="40" height="40" class="size-10" />
			{s('socmedTitle')}
		</h1>
		<p class="mt-2 max-w-2xl text-[var(--muted)]">{s('socmedText')}</p>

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
					class="select w-full rounded-lg border-[var(--line)] bg-[var(--bg-2)] sm:w-48"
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
					class="input w-full rounded-lg border-[var(--line)] bg-[var(--bg-2)]"
				/>
				<button
					type="submit"
					class="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-[var(--accent-ink)] transition hover:brightness-110"
				>
					<IconSearch class="size-4" aria-hidden="true" />
					{s('socmedSearch')}
				</button>
			</form>
		</section>

		<section class="mt-8">
			<h2 class="text-lg font-extrabold text-[var(--strong)]">{s('socmedPages')}</h2>
			<p class="mt-1 text-sm text-[var(--muted)]">{s('socmedPagesText')}</p>
			<div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{#each pages as page (page.id)}
					{@const count = page.sections.reduce((sum, section) => sum + section.tools.length, 0)}
					<a
						href="/socmed/{page.id}"
						class="flex items-start gap-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 transition-colors hover:border-[var(--accent)]"
					>
						<span
							class="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"
						>
							<IconUsers class="size-5" aria-hidden="true" />
						</span>
						<span class="min-w-0">
							<strong class="block text-sm font-extrabold text-[var(--strong)]">{page.title}</strong
							>
							<span class="mt-1 block text-xs text-[var(--muted)]">{count} tools</span>
						</span>
						<IconArrowRight
							class="ml-auto size-4 shrink-0 text-[var(--accent)]"
							aria-hidden="true"
						/>
					</a>
				{/each}
			</div>
		</section>

		<p class="mt-8 flex items-center gap-2 text-xs text-[var(--muted)]">
			{s('socmedSourceNote')}
			<a
				href="https://one-plus.github.io/"
				target="_blank"
				rel="noopener noreferrer"
				class="text-[var(--accent)] hover:underline"
			>
				<IconExternal class="inline size-3.5" aria-hidden="true" />
			</a>
		</p>
		<SiteFooter />
	</main>
{/key}
