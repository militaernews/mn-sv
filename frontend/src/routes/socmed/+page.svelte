<script lang="ts">
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconSearch from '~icons/lucide/search';
	import IconUsers from '~icons/lucide/users-round';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { TOOLKIT } from '#lib/apps/socmed/toolkit.js';
	import type { ToolkitPlatform } from '#lib/apps/socmed/types.js';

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

	const PLATFORM_GROUPS: { id: ToolkitPlatform; label: string }[] = [
		{ id: 'social', label: s('socmedPlatformSocial') },
		{ id: 'search', label: s('socmedPlatformSearch') },
		{ id: 'video', label: s('socmedPlatformVideo') },
		{ id: 'identity', label: s('socmedPlatformIdentity') },
		{ id: 'other', label: s('socmedPlatformOther') }
	];
	const pages = TOOLKIT.filter((page) => page.sections.length > 0);
	const grouped = PLATFORM_GROUPS.map((group) => ({
		...group,
		pages: pages.filter((page) => page.platform === group.id)
	})).filter((group) => group.pages.length > 0);
</script>

{#key localeState.value}
	<SeoHead title={s('socmedTitle')} description={s('socmedText')} path="/socmed" />

	<main class="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
		<section
			class="about-rise mt-5 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-sm"
		>
			<div class="about-ribbon h-1.5 w-full" aria-hidden="true"></div>
			<div class="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
				<img src="/img/socmed.svg" alt="" width="72" height="72" class="size-18 shrink-0" />
				<div>
					<h1 class="text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
						{s('socmedTitle')}
					</h1>
					<p class="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--muted)] sm:text-base">
						{s('socmedText')}
					</p>
				</div>
			</div>
		</section>

		<section
			class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-sm sm:p-6"
		>
			<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
				<IconSearch class="size-5 text-[var(--accent)]" aria-hidden="true" />
				{s('socmedSearchTitle')}
			</h2>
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
					class="select w-full rounded-full border-[var(--line)] bg-[var(--bg-2)] sm:w-44"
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
		</section>

		<section class="mt-8">
			<h2 class="text-lg font-extrabold text-[var(--strong)]">{s('socmedPages')}</h2>
			<p class="mt-1 text-sm text-[var(--muted)]">{s('socmedPagesText')}</p>
			{#each grouped as group (group.id)}
				<div class="mt-6">
					<h3
						class="mb-3 inline-block rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold tracking-widest text-[var(--accent)] uppercase"
					>
						{group.label}
					</h3>
					<div class="grid gap-3 sm:grid-cols-2">
						{#each group.pages as page (page.id)}
							{@const count = page.sections.reduce((sum, section) => sum + section.tools.length, 0)}
							<a
								href="/socmed/{page.id}"
								class="group flex items-center gap-4 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-[var(--accent)] hover:shadow-md"
							>
								<span
									class="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"
								>
									<IconUsers class="size-5" aria-hidden="true" />
								</span>
								<span class="min-w-0 flex-1">
									<strong class="block truncate text-sm font-extrabold text-[var(--strong)]">
										{page.title}
									</strong>
									<span class="mt-0.5 block text-xs text-[var(--muted)]">
										{count}
										{s('socmedToolsLabel')}
									</span>
								</span>
								<IconArrowRight
									class="size-4 shrink-0 text-[var(--accent)] transition-transform group-hover:translate-x-0.5"
									aria-hidden="true"
								/>
							</a>
						{/each}
					</div>
				</div>
			{/each}
		</section>

		<SiteFooter />
	</main>
{/key}
