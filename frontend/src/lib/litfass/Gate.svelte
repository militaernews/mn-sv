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
	<section class="notice">
		<h2>{m.litfassUnavailableTitle()}</h2>
		<p>{m.litfassErrNotConfigured()}</p>
		<div class="ways">
			<a class="lf-button is-main" href={BOT} target="_blank" rel="noreferrer">
				<IconExternalLink class="size-4" aria-hidden="true" />{m.litfassOpenBot()}
			</a>
			<a class="lf-button" href="/docs/litfass">
				<IconBookOpen class="size-4" aria-hidden="true" />{m.litfassReadGuide()}
			</a>
		</div>
	</section>
{:else}
	<div class="intro">
		<section>
			<h2>{m.litfassIntroTitle()}</h2>
			<p>{m.litfassIntroText()}</p>
			<div class="ways">
				<a
					class="lf-button is-main"
					href="/login?next={encodeURIComponent(next)}"
					data-sveltekit-reload
				>
					<IconLogIn class="size-4" aria-hidden="true" />{m.litfassSignInToManage()}
				</a>
				<a class="lf-button" href="/litfass/new">
					<IconPencilLine class="size-4" aria-hidden="true" />{m.litfassWriteFirst()}
				</a>
			</div>
			<p class="hint">{m.litfassWriteFirstHint()}</p>
			<ul>
				{#each FEATURES as { icon: Icon, title, text } (title)}
					<li>
						<Icon class="size-5" aria-hidden="true" />
						<div>
							<h3>{title()}</h3>
							<p>{text()}</p>
						</div>
					</li>
				{/each}
			</ul>
			<a class="lf-link" href="/docs/litfass">
				<IconBookOpen class="size-4" aria-hidden="true" />{m.litfassReadGuide()}
			</a>
		</section>
		<section class="example" aria-labelledby="lf-example-title">
			<h3 id="lf-example-title">{m.litfassExample()}</h3>
			<FilterChips
				small
				label={m.litfassVariant()}
				options={SHAPES.map(({ id, label }) => ({ id, label: label() }))}
				bind:value={shape}
			/>
			<div class="stage">
				{#key shape}<AdCard ad={example} variant={shape} lang={localeState.value} />{/key}
			</div>
			<button
				type="button"
				class="lf-button is-small"
				onclick={() => (look = (look + 1) % STYLE_PRESETS.length)}
			>
				{m.litfassOtherColours()}
			</button>
		</section>
	</div>
{/if}

<style>
	.notice,
	.example {
		border: 1px solid var(--line);
		border-radius: 1.375rem;
		background: var(--card);
		padding: clamp(1.1rem, 3vw, 1.75rem);
	}
	/* Short links work without the advert server, so they may follow. */
	.notice {
		margin-bottom: 1.25rem;
	}
	.intro {
		display: grid;
		gap: 1.75rem;
	}
	.intro > section {
		min-width: 0;
	}
	h2 {
		font-size: clamp(1.35rem, 4vw, 1.9rem);
		line-height: 1.2;
		font-weight: 800;
		color: var(--strong);
		text-wrap: balance;
	}
	h2 + p {
		max-width: 40rem;
		margin-top: 0.5rem;
		font-size: 1rem;
		line-height: 1.6;
	}
	.ways {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		margin-top: 1.1rem;
	}
	.hint {
		margin-top: 0.6rem;
		font-size: 0.85rem;
		color: var(--muted);
	}
	ul {
		display: grid;
		gap: 1rem;
		margin-top: 1.75rem;
		border-top: 1px solid var(--line);
		padding-top: 1.25rem;
	}
	li {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.75rem;
		color: var(--accent);
	}
	h3 {
		font-size: 1rem;
		font-weight: 800;
		color: var(--strong);
	}
	li p {
		font-size: 0.9rem;
		line-height: 1.5;
		color: var(--ink);
	}
	.intro .lf-link {
		margin-top: 0.75rem;
	}
	.example {
		display: grid;
		align-content: start;
		gap: 0.9rem;
	}
	.example > button {
		justify-self: start;
	}
	/* As high as the tallest format, so the page stays still while they are compared. */
	.stage {
		display: grid;
		min-height: 19rem;
		align-items: center;
		justify-items: center;
		border-radius: 1rem;
		background: var(--bg-2);
		padding: 1rem;
	}
	@media (min-width: 60rem) {
		.intro {
			grid-template-columns: minmax(0, 1fr) 25rem;
			align-items: start;
			gap: 3rem;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.stage > :global(*) {
			animation: turn-up 180ms ease-out;
		}
	}
	@keyframes turn-up {
		from {
			opacity: 0;
			transform: scale(0.97);
		}
	}
</style>
