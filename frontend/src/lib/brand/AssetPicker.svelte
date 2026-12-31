<script lang="ts">
	/** Every asset on the chosen background, to search, to pick and to take along as one ZIP. */
	import IconArchive from '~icons/lucide/file-archive';
	import IconEyeOff from '~icons/lucide/eye-off';
	import FilterChips from '#lib/FilterChips.svelte';
	import SearchField from '#lib/SearchField.svelte';
	import {
		BRAND_ASSETS,
		BRAND_GROUPS,
		type BrandAsset,
		type BrandGroup
	} from '#lib/brandAssets.js';
	import { m } from '#lib/paraglide/messages.js';
	import { saveFile } from '#lib/saveFile.js';
	import { pageKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import { toasts } from '#lib/toast.svelte.js';
	import { defaultsOf } from './draft.js';
	import { contrastOn, spanOf, verdictOf } from './ground.js';
	import { GROUND_COLOURS, type Studio } from './studio.svelte.js';

	let { studio, width }: { studio: Studio; /** Of the PNGs. */ width: number } = $props();

	let q = $state('');
	let group = $state<'all' | BrandGroup>('all');
	const groupName = (id: BrandGroup) =>
		BRAND_GROUPS.find((entry) => entry.id === id)?.label() ?? '';

	const words = $derived(q.toLowerCase().split(/\s+/).filter(Boolean));
	const fits = (asset: BrandAsset) => {
		const text = `${asset.label()} ${groupName(asset.group)} ${asset.id}`.toLowerCase();
		return words.every((word) => text.includes(word));
	};
	const matching = $derived(BRAND_ASSETS.filter(fits));
	const found = $derived(
		group === 'all' ? matching : matching.filter((asset) => asset.group === group)
	);
	const groups = $derived([
		{ id: 'all' as const, label: m.brandAll(), count: matching.length },
		...BRAND_GROUPS.map(({ id, label }) => ({
			id,
			label: label(),
			count: matching.filter((asset) => asset.group === id).length
		})).filter(({ id, count }) => count || id === group)
	]);

	/** The colour behind the thumbnails; none on transparent and on a photo. */
	const surface = $derived(
		studio.ground === 'colour'
			? studio.colour
			: studio.ground === 'dark' || studio.ground === 'light'
				? GROUND_COLOURS[studio.ground]
				: undefined
	);
	const pictures = $derived(
		new Map(
			BRAND_ASSETS.map((asset) => [asset.id, asset.src ?? studio.picture(asset, defaultsOf(asset))])
		)
	);
	const lost = $derived.by(() => {
		if (!surface) return new Set<string>();
		const span = spanOf(surface);
		return new Set(
			BRAND_ASSETS.filter(
				({ variant, colours }) =>
					variant === 'wordmark' &&
					[colours?.text, colours?.secondary].some(
						(hex) => hex && verdictOf(contrastOn(hex, span)) === 'weak'
					)
			).map((asset) => asset.id)
		);
	});

	let list = $state<HTMLElement>();
	// Below 1024 px the list is a strip: what a link or undo picked moves into view.
	$effect(() => {
		const tile = list?.querySelector<HTMLElement>(`[data-asset="${studio.asset.id}"]`);
		if (!list || !tile || list.scrollWidth <= list.clientWidth) return;
		list.scrollTo({ left: tile.offsetLeft - (list.clientWidth - tile.offsetWidth) / 2 });
	});

	$effect(() =>
		shortcuts.register([
			{ keys: ['N'], label: m.brandKeyNext },
			{ keys: ['P'], label: m.brandKeyPrevious }
		])
	);
	function onPageKey(event: KeyboardEvent) {
		const step = { n: 1, p: -1 }[pageKey(event) ?? ''];
		if (!step || !found.length) return;
		const at = found.findIndex((asset) => asset.id === studio.asset.id);
		studio.pick(found[at < 0 ? 0 : (at + step + found.length) % found.length]);
	}

	/** Arrow keys move between the assets; Tab still works as usual. */
	function onkeydown(event: KeyboardEvent & { currentTarget: HTMLElement }) {
		const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
		const buttons = [...event.currentTarget.querySelectorAll('button')];
		const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
		const to =
			event.key === 'Home'
				? 0
				: event.key === 'End'
					? buttons.length - 1
					: step && at >= 0
						? at + step
						: null;
		if (to === null || !buttons[to]) return;
		event.preventDefault();
		buttons[to].focus();
	}

	let format = $state<'svg' | 'png'>('svg');
	/** Files that are done while a ZIP is made. */
	let done = $state<number | null>(null);
	async function download() {
		if (done !== null || !found.length) return;
		const assets = found;
		done = 0;
		try {
			const name = `militaernews-${group === 'all' ? 'brand' : group}-${format}.zip`;
			saveFile(await studio.zipFile(assets, format, width, (count) => (done = count)), name);
			toasts.show(m.brandSavedAs({ name }));
		} catch {
			toasts.show(m.brandDownloadFailed(), { tone: 'error' });
		} finally {
			done = null;
		}
	}
</script>

<svelte:window onkeydown={onPageKey} />

<section aria-labelledby="brand-library">
	<h2 id="brand-library">{m.brandLibrary()}</h2>
	<p class="note">{m.brandLibraryText()}</p>

	<SearchField
		bind:value={q}
		label={m.brandSearch()}
		found={m.brandFound({ count: found.length, total: BRAND_ASSETS.length })}
		class="mt-3"
	/>
	<div class="mt-3">
		<FilterChips options={groups} bind:value={group} label={m.brandLibrary()} small />
	</div>

	{#if found.length}
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<ul class="tiles" bind:this={list} aria-label={m.brandLibrary()} {onkeydown}>
			{#each found as asset (asset.id)}
				{const src = $derived(pictures.get(asset.id))}
				<li>
					<button
						type="button"
						data-asset={asset.id}
						aria-pressed={asset.id === studio.asset.id}
						onclick={() => studio.pick(asset)}
					>
						<span class={['thumb', !surface && 'is-clear']} style:background-color={surface}>
							{#if src}<img {src} alt="" loading="lazy" />{/if}
							{#if lost.has(asset.id)}
								<span class="lost" title={m.brandReadsBadly()}>
									<IconEyeOff class="size-3.5" aria-hidden="true" />
									<span class="sr-only">{m.brandReadsBadly()}</span>
								</span>
							{/if}
						</span>
						<span class="what">{asset.label()}</span>
						<span class="kind">{groupName(asset.group)}</span>
					</button>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="nothing">
			{m.brandNothing({ query: q.trim() })}
			<button
				type="button"
				onclick={() => {
					q = '';
					group = 'all';
				}}>{m.brandShowAll()}</button
			>
		</p>
	{/if}

	{#if found.length > 1}
		<div class="all">
			<div class="formats" role="group" aria-label={m.brandVariant()}>
				{#each ['svg', 'png'] as const as id (id)}
					<button type="button" aria-pressed={format === id} onclick={() => (format = id)}>
						{id === 'svg' ? 'SVG' : `PNG, ${width} px`}
					</button>
				{/each}
			</div>
			<button type="button" class="zip" aria-disabled={done !== null} onclick={download}>
				<IconArchive class="size-4.5" aria-hidden="true" />
				{done === null
					? m.brandZip({ count: found.length })
					: m.brandFound({ count: done, total: found.length })}
			</button>
			{#if done !== null}
				<progress value={done} max={found.length} aria-label={m.brandRendering()}></progress>
			{/if}
			<p class="note">{m.brandZipText()}</p>
		</div>
	{/if}
</section>

<style>
	.note {
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.tiles {
		display: grid;
		/* Phones and tablets: two rows to swipe through, so the files stay close. */
		grid-auto-columns: 7.25rem;
		grid-auto-flow: column;
		grid-template-rows: repeat(2, auto);
		gap: 0.6rem;
		overflow-x: auto;
		overscroll-behavior-x: contain;
		scroll-snap-type: x proximity;
		scroll-padding-inline: 1rem;
		margin: 0.6rem -1rem 0;
		padding: 0.35rem 1rem 0.75rem;
	}
	.tiles li {
		scroll-snap-align: start;
	}
	.tiles button {
		display: grid;
		width: 100%;
		height: 100%;
		align-content: start;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.35rem;
		text-align: left;
		transition:
			border-color 150ms ease,
			transform 150ms ease;
	}
	.tiles button:hover {
		border-color: var(--accent);
		transform: translateY(-2px);
	}
	.tiles button:active {
		transform: scale(0.97);
	}
	.tiles button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.tiles button[aria-pressed='true'] {
		border-color: var(--accent);
		box-shadow: 0 0 0 2px var(--accent);
	}
	.thumb {
		position: relative;
		display: flex;
		height: 4.25rem;
		align-items: center;
		justify-content: center;
		border-radius: 0.7rem;
		padding: 0.4rem;
		transition: background-color 200ms ease;
	}
	.thumb.is-clear {
		background-color: #fff;
		background-image: conic-gradient(#d5dde6 25%, transparent 0 50%, #d5dde6 0 75%, transparent 0);
		background-size: 12px 12px;
	}
	.thumb img {
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
	}
	.lost {
		position: absolute;
		right: 0.25rem;
		bottom: 0.25rem;
		display: grid;
		width: 1.4rem;
		height: 1.4rem;
		place-items: center;
		border-radius: 50%;
		background: var(--color-warning);
		color: #fff;
	}
	.what {
		display: -webkit-box;
		overflow: hidden;
		margin: 0.4rem 0.3rem 0;
		font-size: 0.8rem;
		font-weight: 700;
		-webkit-box-orient: vertical;
		line-clamp: 2;
		-webkit-line-clamp: 2;
		line-height: 1.3;
		overflow-wrap: anywhere;
		color: var(--strong);
	}
	.kind {
		overflow: hidden;
		padding: 0 0.3rem 0.2rem;
		font-size: 0.72rem;
		line-height: 1.4;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--muted);
	}
	.nothing {
		margin-top: 1rem;
		border: 1px dashed var(--line);
		border-radius: 1rem;
		padding: 1.25rem;
		color: var(--muted);
	}
	.nothing button {
		min-height: 2.75rem;
		padding-inline: 0.5rem;
		font-weight: 700;
		color: var(--accent);
	}
	.all {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem;
		margin-top: 1rem;
	}
	.formats {
		display: inline-flex;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0.2rem;
	}
	.formats button {
		min-height: 2.75rem;
		border-radius: 999px;
		padding-inline: 0.95rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--muted);
	}
	.formats button[aria-pressed='true'] {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.zip {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding-inline: 1.05rem;
		font-size: 0.875rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			transform 150ms ease;
	}
	.zip:hover {
		border-color: var(--accent);
	}
	.zip:active {
		transform: scale(0.97);
	}
	.formats button:focus-visible,
	.zip:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.all progress {
		flex-basis: 100%;
		height: 0.4rem;
		accent-color: var(--accent);
	}
	.all .note {
		flex-basis: 100%;
	}
	@media (min-width: 1024px) {
		.tiles {
			grid-auto-flow: row;
			grid-template-rows: none;
			grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr));
			overflow: visible;
			margin-inline: 0;
			padding-inline: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.tiles button,
		.thumb,
		.zip {
			transition: none;
		}
	}
</style>
