<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import IconHistory from '~icons/lucide/history';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import SeoHead from '#lib/SeoHead.svelte';
	import { reveal } from '#lib/reveal.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { formatDate } from '#lib/date.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	const title = $derived(s('changelogTitle'));
	const description = $derived(s('changelogText'));
	let copied = $state(false);
	async function copyLink() {
		try {
			await navigator.clipboard.writeText(window.location.href);
			copied = true;
			setTimeout(() => (copied = false), 1800);
		} catch {
			// Clipboard unavailable.
		}
	}

	const SCOPE_NAMES: Record<string, string> = {
		newsmix: 'Newsmix',
		viz: 'Viz',
		chart: 'Chart',
		geo: 'Geo',
		fwd: 'Fwd'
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
		<div use:reveal={{ y: 18 }} class="flex flex-wrap items-start justify-between gap-4">
			<div>
				<h1
					class="mt-5 flex items-center gap-3 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl"
				>
					<IconHistory class="size-8 text-[var(--accent)]" />
					{title}
				</h1>
				<p class="mt-2 text-[var(--muted)]">{description}</p>
			</div>
			<button
				type="button"
				onclick={copyLink}
				class="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--card)] px-4 py-2 text-sm font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
			>
				{#if copied}
					<IconCheck class="size-4" aria-hidden="true" />
					{m.docsLinkCopied()}
				{:else}
					<IconCopy class="size-4" aria-hidden="true" />
					{m.docsCopyLink()}
				{/if}
			</button>
		</div>

		<div class="mt-8 space-y-5">
			{#each data.releases as release, i (release.date)}
				<section
					use:reveal={{ y: 18, delay: Math.min(i * 50, 200) }}
					class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 transition-colors duration-200 hover:border-[color-mix(in_srgb,var(--accent)_35%,var(--line))] sm:p-6"
				>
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

		<SiteFooter />
	</main>
{/key}
