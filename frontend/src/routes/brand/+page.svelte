<script lang="ts">
	import { onMount } from 'svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import AssetPicker from '#lib/brand/AssetPicker.svelte';
	import Colours from '#lib/brand/Colours.svelte';
	import ContrastCheck from '#lib/brand/ContrastCheck.svelte';
	import Controls from '#lib/brand/Controls.svelte';
	import DownloadPanel from '#lib/brand/DownloadPanel.svelte';
	import FontSpecimen from '#lib/brand/FontSpecimen.svelte';
	import Rules from '#lib/brand/Rules.svelte';
	import Stage from '#lib/brand/Stage.svelte';
	import WatermarkSetting from '#lib/brand/WatermarkSetting.svelte';
	import { changesOf, readDraft } from '#lib/brand/draft.js';
	import { parseColour } from '#lib/brand/palette.js';
	import { GROUNDS, Studio, type Ground } from '#lib/brand/studio.svelte.js';
	import { BRAND_ASSETS } from '#lib/brandAssets.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import { pack, unpack } from '#lib/packed.js';
	import { m } from '#lib/paraglide/messages.js';
	import { isTyping, modKey, pageKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import { toasts } from '#lib/toast.svelte.js';

	const studio = new Studio();
	let width = $state(1024);
	let ownWatermark = $state(false);
	let downloads = $state<ReturnType<typeof DownloadPanel>>();
	const PAIR = { text: '#9fb6c9', on: '#0d2648' };
	let text = $state(PAIR.text);
	let on = $state(PAIR.on);

	// ── The address holds what is open: asset, background and the pair of colours for
	//    everybody to see, the own words and colours behind the "#".

	let opened = $state(false);
	/** The draft, packed for a link. Empty while the asset is as it ships. */
	let code = $state('');
	const inLink = 'd=';

	onMount(() => {
		void open();
		return () => studio.dropPhoto();
	});
	async function open() {
		const { searchParams, hash } = new URL(window.location.href);
		const ground = searchParams.get('ground') ?? '';
		if (GROUNDS.includes(ground as Ground) && ground !== 'colour' && ground !== 'photo')
			studio.ground = ground as Ground;
		else if (parseColour(ground)) {
			studio.colour = parseColour(ground)!;
			studio.ground = 'colour';
		}
		text = parseColour(searchParams.get('text') ?? '') ?? text;
		on = parseColour(searchParams.get('on') ?? '') ?? on;
		const shipped = readDraft({ asset: searchParams.get('asset') });
		const shared = hash.startsWith(`#${inLink}`)
			? readDraft(await unpack(hash.slice(1 + inLink.length)))
			: shipped;
		if (hash.startsWith(`#${inLink}`) && !shared) toasts.show(m.brandLinkBad(), { tone: 'error' });
		studio.start(shared ?? shipped);
		opened = true;
	}

	$effect(() => {
		const options = changesOf(studio.draft);
		if (!Object.keys(options).length) {
			code = '';
			return;
		}
		let live = true;
		void pack({ asset: studio.draft.asset, options }).then((packed) => {
			if (live) code = packed;
		});
		return () => (live = false);
	});

	const query = $derived({
		asset: [studio.asset.id, BRAND_ASSETS[0].id],
		ground: [
			studio.ground === 'colour'
				? studio.colour.slice(1)
				: studio.ground === 'photo'
					? 'dark'
					: studio.ground,
			'dark'
		],
		text: [text.slice(1), PAIR.text.slice(1)],
		on: [on.slice(1), PAIR.on.slice(1)]
	} satisfies Record<string, [string, string]>);
	$effect(() => {
		if (!opened) return;
		// The name of a section stays in the address until there is a draft to keep.
		const drafted = code
			? inLink + code
			: window.location.hash.startsWith(`#${inLink}`)
				? ''
				: undefined;
		return keepInUrl(query, drafted);
	});
	function link() {
		const url = new URL('/brand', window.location.href);
		for (const key of ['asset', 'ground'] as const) {
			const [value, standard] = query[key];
			if (value !== standard) url.searchParams.set(key, value);
		}
		url.hash = code && inLink + code;
		return url.href;
	}

	// ── Keys

	$effect(() =>
		shortcuts.register([
			{ keys: [modKey(), 'Z'], label: m.toastUndo },
			{ keys: [modKey(), '⇧', 'Z'], label: m.chRedo },
			{ keys: ['B'], label: m.brandKeyGround },
			{ keys: ['S'], label: m.brandPng }
		])
	);
	function onkeydown(event: KeyboardEvent) {
		if ((event.metaKey || event.ctrlKey) && !event.altKey && !isTyping(event.target)) {
			const key = event.key.toLowerCase();
			if (key !== 'z' && key !== 'y') return;
			event.preventDefault();
			if (key === 'y' || event.shiftKey) studio.redo();
			else studio.undo();
			return;
		}
		const key = pageKey(event);
		if (key === 's') void downloads?.savePng();
		else if (key === 'b')
			studio.ground = GROUNDS[(GROUNDS.indexOf(studio.ground) + 1) % GROUNDS.length];
	}

	const sections = $derived([
		['brand-editor', m.brandGroupLogos()],
		['brand-colours', m.brandColours()],
		['brand-contrast', m.brandContrast()],
		['brand-fonts', m.brandFonts()],
		['brand-rules', m.brandRules()],
		['brand-chart-watermark', m.brandChartWatermark()]
	]);
</script>

<svelte:window {onkeydown} />

{#key localeState.value}
	<SeoHead title={m.brandTitle()} description={m.brandText()} path="/brand" />

	<main class="brand mx-auto w-full max-w-6xl min-w-0 px-4 sm:px-6">
		<header class="pt-8 pb-4 sm:pt-12">
			<h1 class="text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
				{m.brandTitle()}
			</h1>
			<p class="mt-2 max-w-2xl text-[var(--muted)]">{m.brandText()}</p>
		</header>
		<nav aria-label={m.docsOnThisPage()}>
			{#each sections as [id, name] (id)}<a href="#{id}">{name}</a>{/each}
		</nav>

		<div class="studio" id="brand-editor">
			<div class="shown">
				<h2 class="where">{m.brandStage()}</h2>
				<Stage {studio} />
				<div class="library"><AssetPicker {studio} {width} /></div>
			</div>
			<div class="side">
				<div class="box"><DownloadPanel bind:this={downloads} {studio} bind:width {link} /></div>
				<div class="box"><Controls {studio} {ownWatermark} /></div>
			</div>
		</div>

		<Colours />
		<ContrastCheck bind:text bind:on />
		<FontSpecimen {studio} />
		<Rules />
		<WatermarkSetting bind:allowed={ownWatermark} />
	</main>
	<SiteFooter />
{/key}

<style>
	.brand {
		padding-bottom: 3.5rem;
	}
	.brand > :global(section) {
		margin-top: 3.5rem;
	}
	.brand :global(h2) {
		font-size: 1.35rem;
		font-weight: 800;
		letter-spacing: -0.01em;
		line-height: 1.25;
		scroll-margin-top: calc(var(--site-header) + 1rem);
		color: var(--strong);
	}
	.brand :global(.lead) {
		margin-top: 0.25rem;
		max-width: 42rem;
		color: var(--muted);
	}

	nav {
		display: flex;
		gap: 0.5rem;
		overflow-x: auto;
		overscroll-behavior-x: contain;
		scrollbar-width: none;
		margin-inline: -1rem;
		padding: 0.3rem 1rem;
	}
	nav a {
		display: inline-flex;
		min-height: 2.75rem;
		flex: none;
		align-items: center;
		border-radius: 999px;
		background: var(--accent-soft);
		padding-inline: 1rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
		transition: transform 150ms ease;
	}
	nav a:active {
		transform: scale(0.97);
	}
	nav a:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	/* One column: the picture is a child of the whole studio, so it stays in view while the
	   controls under it are used. */
	.studio {
		display: flex;
		scroll-margin-top: var(--site-header);
		flex-direction: column;
		margin-top: 1.25rem;
	}
	.shown {
		display: contents;
	}
	.where {
		margin-bottom: 0.7rem;
	}
	.library {
		margin-top: 1.75rem;
	}
	.side {
		display: grid;
		gap: 1rem;
		margin-top: 1.5rem;
	}
	.box {
		min-width: 0;
		border: 1px solid var(--line);
		border-radius: 1.4rem;
		background: var(--card);
		padding: 1.1rem;
	}
	@media (min-width: 720px) and (max-width: 1023px) {
		.side {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			align-items: start;
		}
	}
	@media (min-width: 1024px) {
		.studio {
			display: grid;
			grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr);
			align-items: start;
			gap: 1.75rem;
		}
		.shown {
			display: block;
			min-width: 0;
		}
		.side {
			margin-top: 0;
		}
		.box {
			padding: 1.35rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		nav a {
			transition: none;
		}
	}
</style>
