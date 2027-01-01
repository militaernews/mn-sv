<script lang="ts">
	/** What the advert pages show as long as the manager cannot load: what it is good for, an
	 *  example to try and the way in, or that this site has no advert server. */
	import type { Snippet } from 'svelte';
	import IconBookOpen from '~icons/lucide/book-open';
	import IconChart from '~icons/lucide/chart-no-axes-column-increasing';
	import IconExternalLink from '~icons/lucide/external-link';
	import IconLogIn from '~icons/lucide/log-in';
	import IconMapPinned from '~icons/lucide/map-pinned';
	import IconMegaphone from '~icons/lucide/megaphone';
	import IconPencilLine from '~icons/lucide/pencil-line';
	import FilterChips from '#lib/FilterChips.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import AdCard from './AdCard.svelte';
	import { STYLE_PRESETS } from './adForm.js';
	import { BOT, SHAPES } from './names.js';
	import type { Ad } from './types.js';

	let {
		signedIn,
		configured,
		next,
		children
	}: {
		signedIn: boolean;
		configured: boolean;
		next: string;
		children: Snippet;
	} = $props();

	const FEATURES = [
		{ icon: IconMegaphone, title: m.litfassIntroAdsTitle, text: m.litfassIntroAdsText },
		{
			icon: IconMapPinned,
			title: m.litfassIntroPlacementsTitle,
			text: m.litfassIntroPlacementsText
		},
		{ icon: IconChart, title: m.litfassIntroStatsTitle, text: m.litfassIntroStatsText }
	];

	let shape = $state<(typeof SHAPES)[number]['id']>('card');
	let look = $state(0);
	const example = $derived<Ad>({
		id: 'example',
		url: '',
		emoji: '📣',
		style: STYLE_PRESETS[look],
		text: {
			en: {
				title: m.litfassSampleTitle(),
				body: m.litfassSampleBody(),
				cta: m.litfassSampleCta()
			}
		}
	});
</script>

{#if signedIn && configured}
	{@render children()}
{:else if signedIn}
	<section
		class="notice mb-5 rounded-[1.375rem] border border-line bg-card p-[clamp(1.1rem,3vw,1.75rem)]"
	>
		<h2
			class="[font-size:clamp(1.35rem,4vw,1.9rem)] leading-[1.2] font-extrabold text-strong text-balance"
		>
			{m.litfassUnavailableTitle()}
		</h2>
		<p class="mt-2 max-w-[40rem] text-base leading-[1.6]">{m.litfassErrNotConfigured()}</p>
		<div class="ways mt-[1.1rem] flex flex-wrap gap-[0.6rem]">
			<a
				class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
				href={BOT}
				target="_blank"
				rel="noreferrer"
			>
				<IconExternalLink class="size-4" aria-hidden="true" />{m.litfassOpenBot()}
			</a>
			<a
				class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
				href="/docs/litfass"
			>
				<IconBookOpen class="size-4" aria-hidden="true" />{m.litfassReadGuide()}
			</a>
		</div>
	</section>
{:else}
	<div
		class="intro grid gap-7 min-[60rem]:grid-cols-[minmax(0,1fr)_25rem] min-[60rem]:items-start min-[60rem]:gap-12"
	>
		<section class="min-w-0">
			<h2
				class="[font-size:clamp(1.35rem,4vw,1.9rem)] leading-[1.2] font-extrabold text-strong text-balance"
			>
				{m.litfassIntroTitle()}
			</h2>
			<p class="mt-2 max-w-[40rem] text-base leading-[1.6]">{m.litfassIntroText()}</p>
			<div class="ways mt-[1.1rem] flex flex-wrap gap-[0.6rem]">
				<a
					class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					href="/login?next={encodeURIComponent(next)}"
					data-sveltekit-reload
				>
					<IconLogIn class="size-4" aria-hidden="true" />{m.litfassSignInToManage()}
				</a>
				<a
					class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					href="/litfass/new"
				>
					<IconPencilLine class="size-4" aria-hidden="true" />{m.litfassWriteFirst()}
				</a>
			</div>
			<p class="hint mt-[0.6rem] text-[0.85rem] text-muted">{m.litfassWriteFirstHint()}</p>
			<ul class="mt-7 grid gap-4 border-t border-line pt-5">
				{#each FEATURES as { icon: Icon, title, text } (title)}
					<li class="grid grid-cols-[auto_minmax(0,1fr)] gap-3 text-accent">
						<Icon class="size-5" aria-hidden="true" />
						<div>
							<h3 class="text-base font-extrabold text-strong">{title()}</h3>
							<p class="text-[0.9rem] leading-normal text-ink">{text()}</p>
						</div>
					</li>
				{/each}
			</ul>
			<a
				class="mt-3 inline-flex min-h-11 items-center justify-center gap-[0.45rem] text-[0.9rem] font-bold text-accent hover:underline"
				href="/docs/litfass"
			>
				<IconBookOpen class="size-4" aria-hidden="true" />{m.litfassReadGuide()}
			</a>
		</section>
		<section
			class="example min-w-0 grid content-start gap-[0.9rem] rounded-[1.375rem] border border-line bg-card p-[clamp(1.1rem,3vw,1.75rem)]"
			aria-labelledby="lf-example-title"
		>
			<h3 id="lf-example-title" class="text-base font-extrabold text-strong">
				{m.litfassExample()}
			</h3>
			<FilterChips
				small
				label={m.litfassVariant()}
				options={SHAPES.map(({ id, label }) => ({ id, label: label() }))}
				bind:value={shape}
			/>
			<div
				class="stage grid min-h-[19rem] items-center justify-items-center rounded-2xl bg-page-2 p-4 motion-safe:[&>*]:animate-[lf-gate-turn-up_180ms_ease-out]"
			>
				{#key shape}<AdCard ad={example} variant={shape} lang={localeState.value} />{/key}
			</div>
			<button
				type="button"
				class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 min-h-9 relative px-3.5 text-[0.825rem] after:absolute after:inset-x-0 after:-inset-y-1.5 justify-self-start"
				onclick={() => (look = (look + 1) % STYLE_PRESETS.length)}
			>
				{m.litfassOtherColours()}
			</button>
		</section>
	</div>
{/if}

<style>
	@keyframes -global-lf-gate-turn-up {
		from {
			opacity: 0;
			transform: scale(0.97);
		}
	}
</style>
