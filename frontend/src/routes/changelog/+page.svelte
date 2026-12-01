<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import IconHistory from '~icons/lucide/history';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { formatDate } from '#lib/date.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	const title = $derived(s('changelogTitle'));
	const description = $derived(s('changelogText'));

	const SCOPE_NAMES: Record<string, string> = {
		newsmix: 'Newsmix',
		viz: 'Viz',
		chart: 'Chart',
		geo: 'Geo',
		fwd: 'fwd',
		backend: 'Backend'
	};
	const scopeLabel = (scope: string) =>
		scope === 'general'
			? s('changelogScopeGeneral')
			: scope === 'bots'
				? s('changelogScopeBots')
				: (SCOPE_NAMES[scope] ?? scope);
</script>

{#key localeState.value}
	<SeoHead {title} {description} path="/changelog" />

	<main class="mx-auto max-w-3xl px-4 py-12 sm:px-6">
		<h1
			class="mt-5 flex items-center gap-3 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl"
		>
			<IconHistory class="size-8 text-[var(--accent)]" />
			{title}
		</h1>
		<p class="mt-2 text-[var(--muted)]">{description}</p>

		<div class="mt-8 space-y-5">
			{#each data.releases as release (release.date)}
				<section class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
					<h2 class="text-lg font-extrabold text-[var(--accent)]">
						{formatDate(release.date)}
					</h2>
					<div class="mt-4 space-y-6">
						{#each release.scopes as group (group.scope)}
							<section id="{release.date}-{group.scope}" data-scope={group.scope}>
								<h3 class="text-base font-extrabold text-[var(--strong)]">
									{scopeLabel(group.scope)}
								</h3>
								<div class="mt-2 space-y-3">
									{#each group.kinds as kindGroup (kindGroup.kind)}
										<div>
											<h4
												class="badge badge-sm {kindGroup.kind === 'added'
													? 'badge-success'
													: 'badge-warning'} font-bold"
											>
												{kindGroup.kind === 'added' ? s('changelogAdded') : s('changelogFixed')}
											</h4>
											<ul
												class="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-relaxed text-[var(--muted)] marker:text-[var(--accent)]"
											>
												{#each kindGroup.changes as change (change.text)}
													<li>{change.text}</li>
												{/each}
											</ul>
										</div>
									{/each}
								</div>
							</section>
						{/each}
					</div>
				</section>
			{/each}
		</div>

		<nav
			class="mt-10 flex flex-wrap gap-4 border-t border-[var(--line)] pt-6 text-sm font-semibold"
		>
			<a class="text-[var(--accent)] hover:underline" href="/about">{s('navAbout')}</a>
			<a class="text-[var(--accent)] hover:underline" href="/docs">{s('navDocs')}</a>
			<a class="text-[var(--accent)] hover:underline" href="/settings">{s('navSettings')}</a>
		</nav>
		<SiteFooter />
	</main>
{/key}
