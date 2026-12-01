<script lang="ts">
	/** What the litfass pages show before the manager can load: a short intro with a
	 * sign-in link, a note for accounts without Telegram, or that the server is not set up. */
	import type { Snippet } from 'svelte';
	import IconLogIn from '~icons/lucide/log-in';
	import IconSend from '~icons/lucide/send';
	import IconBookOpen from '~icons/lucide/book-open';
	import IconMegaphone from '~icons/lucide/megaphone';
	import IconLayoutGrid from '~icons/lucide/layout-grid';
	import IconChart from '~icons/lucide/chart-no-axes-column-increasing';
	import { t } from './i18n.js';

	let {
		signedIn,
		hasTelegram,
		configured,
		next,
		children
	}: {
		signedIn: boolean;
		hasTelegram: boolean;
		configured: boolean;
		next: string;
		children: Snippet;
	} = $props();

	const FEATURES = [
		{ icon: IconMegaphone, title: 'introAdsTitle', text: 'introAdsText' },
		{ icon: IconLayoutGrid, title: 'introPlacementsTitle', text: 'introPlacementsText' },
		{ icon: IconChart, title: 'introStatsTitle', text: 'introStatsText' }
	];
</script>

{#if signedIn && hasTelegram && configured}
	{@render children()}
{:else}
	<section
		class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-sm sm:p-6"
	>
		{#if !signedIn}
			<h2 class="text-lg font-extrabold text-[var(--strong)]">{t('introTitle')}</h2>
			<p class="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">{t('introText')}</p>
			<ul class="mt-5 grid gap-3 sm:grid-cols-3">
				{#each FEATURES as feature (feature.title)}
					<li class="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-4">
						<feature.icon class="size-5 text-[var(--accent)]" aria-hidden="true" />
						<p class="mt-2 text-sm font-bold text-[var(--strong)]">{t(feature.title)}</p>
						<p class="mt-1 text-xs leading-relaxed text-[var(--muted)]">{t(feature.text)}</p>
					</li>
				{/each}
			</ul>
			<div class="mt-5 flex flex-wrap gap-2">
				<a
					class="btn min-h-11 rounded-full btn-primary btn-sm"
					href={`/login?next=${encodeURIComponent(next)}`}
					data-sveltekit-reload
				>
					<IconLogIn class="size-4" aria-hidden="true" />
					{t('signInToManage')}
				</a>
				<a class="btn min-h-11 rounded-full btn-outline btn-sm" href="/docs/litfass">
					<IconBookOpen class="size-4" aria-hidden="true" />
					{t('readGuide')}
				</a>
			</div>
		{:else if !hasTelegram}
			<h2 class="text-lg font-extrabold text-[var(--strong)]">{t('telegramTitle')}</h2>
			<p class="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">{t('telegramText')}</p>
			<div class="mt-5 flex flex-wrap gap-2">
				<a
					class="btn min-h-11 rounded-full btn-primary btn-sm"
					href={`/login?next=${encodeURIComponent(next)}`}
					data-sveltekit-reload
				>
					<IconSend class="size-4" aria-hidden="true" />
					{t('telegramSignIn')}
				</a>
				<a
					class="btn min-h-11 rounded-full btn-outline btn-sm"
					href="https://t.me/litfass_advertisement_bot"
					target="_blank"
					rel="noreferrer"
				>
					{t('openBot')}
				</a>
			</div>
		{:else}
			<h2 class="text-lg font-extrabold text-[var(--strong)]">{t('unavailableTitle')}</h2>
			<p class="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
				{t('errNotConfigured')}
			</p>
		{/if}
	</section>
{/if}
