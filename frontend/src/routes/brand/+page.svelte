<script lang="ts">
	import { onMount } from 'svelte';
	import PageHeader from '#lib/PageHeader.svelte';
	import PageShell from '#lib/PageShell.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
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
	let currentSection = $state('brand-editor');

	$effect(() => {
		const ids = sections.map(([id]) => id);
		let frame = 0;
		const update = () => {
			frame = 0;
			const root = getComputedStyle(document.documentElement);
			const header = parseFloat(root.getPropertyValue('--site-header')) || 64;
			const line = header + 24;
			let here = ids[0];
			for (const id of ids) {
				const element = document.getElementById(id);
				if (element && element.getBoundingClientRect().top <= line) here = id;
			}
			if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2)
				here = ids.at(-1) ?? here;
			currentSection = here;
		};
		const onScroll = () => {
			frame ||= requestAnimationFrame(update);
		};
		update();
		window.addEventListener('scroll', onScroll, { passive: true });
		window.addEventListener('resize', onScroll);
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener('scroll', onScroll);
			window.removeEventListener('resize', onScroll);
		};
	});
</script>

<svelte:window {onkeydown} />

{#key localeState.value}
	<SeoHead title={m.brandTitle()} description={m.brandText()} path="/brand" />

	<PageShell
		class="[&>section]:mt-14 [&_h2]:scroll-mt-[calc(var(--site-header)_+_1rem)] [&_h2]:text-[1.35rem] [&_h2]:leading-[1.25] [&_h2]:font-extrabold [&_h2]:tracking-[-0.01em] [&_h2]:text-strong"
	>
		<PageHeader title={m.brandTitle()} lead={m.brandText()} />
		<nav
			class="flex -mx-4 gap-2 overflow-x-auto overscroll-x-contain px-4 py-[0.3rem] [scrollbar-width:none]"
			aria-label={m.docsOnThisPage()}
		>
			{#each sections as [id, name] (id)}
				<a
					class="inline-flex min-h-11 flex-none items-center rounded-full bg-accent-soft px-4 text-sm font-bold text-accent transition-transform duration-150 ease-[ease] aria-[current=location]:shadow-[inset_0_0_0_1px_var(--accent)] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-[0.97] motion-reduce:transition-none"
					href="#{id}"
					aria-current={currentSection === id ? 'location' : undefined}>{name}</a
				>
			{/each}
		</nav>

		<div
			class="mt-14 flex flex-col scroll-mt-[calc(var(--site-header)_+_1rem)] lg:grid lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start lg:gap-7"
			id="brand-editor"
		>
			<div class="contents lg:block lg:min-w-0">
				<h2 class="mb-[0.7rem]">{m.brandStage()}</h2>
				<Stage {studio} />
				<div class="mt-7"><AssetPicker {studio} {width} /></div>
			</div>
			<div
				class="mt-6 grid gap-4 [@media(min-width:720px)_and_(max-width:1023px)]:grid-cols-2 [@media(min-width:720px)_and_(max-width:1023px)]:items-start lg:mt-0"
			>
				<div class="min-w-0 rounded-[1.4rem] border border-line bg-card p-[1.1rem] lg:p-[1.35rem]">
					<DownloadPanel bind:this={downloads} {studio} bind:width {link} />
				</div>
				<div class="min-w-0 rounded-[1.4rem] border border-line bg-card p-[1.1rem] lg:p-[1.35rem]">
					<Controls {studio} {ownWatermark} />
				</div>
			</div>
		</div>

		<Colours />
		<ContrastCheck bind:text bind:on />
		<FontSpecimen {studio} />
		<Rules />
		<WatermarkSetting bind:allowed={ownWatermark} />
	</PageShell>
{/key}
