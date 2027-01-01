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
	<p class="text-sm leading-normal text-muted">{m.brandLibraryText()}</p>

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
		<ul
			class="mt-[0.6rem] -mx-4 grid auto-cols-[7.25rem] grid-flow-col grid-rows-[repeat(2,auto)] gap-[0.6rem] overflow-x-auto overscroll-x-contain scroll-px-4 px-4 pt-[0.35rem] pb-3 [scroll-snap-type:x_proximity] lg:mx-0 lg:grid-flow-row lg:grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] lg:grid-rows-none lg:overflow-visible lg:px-0"
			bind:this={list}
			aria-label={m.brandLibrary()}
			{onkeydown}
		>
			{#each found as asset (asset.id)}
				{const src = $derived(pictures.get(asset.id))}
				<li class="snap-start">
					<button
						type="button"
						class="group/tile grid h-full w-full content-start rounded-2xl border border-line bg-card p-[0.35rem] text-left transition-[border-color,translate,scale] duration-150 ease-[ease] hover:-translate-y-0.5 hover:border-accent active:scale-[0.97] aria-pressed:border-accent aria-pressed:shadow-[0_0_0_2px_var(--accent)] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
						data-asset={asset.id}
						aria-pressed={asset.id === studio.asset.id}
						onclick={() => studio.pick(asset)}
					>
						<span
							class={[
								'relative flex h-[4.25rem] items-center justify-center rounded-[0.7rem] p-[0.4rem] transition-colors duration-200 ease-[ease] motion-reduce:transition-none',
								!surface &&
									'bg-white [background-image:conic-gradient(#d5dde6_25%,transparent_0_50%,#d5dde6_0_75%,transparent_0)] [background-size:12px_12px]'
							]}
							style:background-color={surface}
						>
							{#if src}<img
									class="max-h-full max-w-full object-contain"
									{src}
									alt=""
									loading="lazy"
								/>{/if}
							{#if lost.has(asset.id)}
								<span
									class="absolute right-1 bottom-1 grid size-[1.4rem] place-items-center rounded-full bg-warning text-white"
									title={m.brandReadsBadly()}
								>
									<IconEyeOff class="size-3.5" aria-hidden="true" />
									<span class="sr-only">{m.brandReadsBadly()}</span>
								</span>
							{/if}
						</span>
						<span
							class="line-clamp-2 mx-[0.3rem] mt-[0.4rem] text-[0.8rem] leading-[1.3] font-bold [overflow-wrap:anywhere] text-strong"
							>{asset.label()}</span
						>
						<span
							class="overflow-hidden px-[0.3rem] pb-[0.2rem] text-[0.72rem] leading-[1.4] text-ellipsis whitespace-nowrap text-muted"
							>{groupName(asset.group)}</span
						>
					</button>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="mt-4 rounded-2xl border border-dashed border-line p-5 text-muted">
			{m.brandNothing({ query: q.trim() })}
			<button
				type="button"
				class="min-h-11 px-2 font-bold text-accent"
				onclick={() => {
					q = '';
					group = 'all';
				}}>{m.brandShowAll()}</button
			>
		</p>
	{/if}

	{#if found.length > 1}
		<div class="mt-4 flex flex-wrap items-center gap-[0.6rem]">
			<div
				class="inline-flex rounded-full border border-line bg-card p-[0.2rem]"
				role="group"
				aria-label={m.brandVariant()}
			>
				{#each ['svg', 'png'] as const as id (id)}
					<button
						type="button"
						class="min-h-11 rounded-full px-[0.95rem] text-[0.85rem] font-bold text-muted aria-pressed:bg-accent-soft aria-pressed:text-accent focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent"
						aria-pressed={format === id}
						onclick={() => (format = id)}
					>
						{id === 'svg' ? 'SVG' : `PNG, ${width} px`}
					</button>
				{/each}
			</div>
			<button
				type="button"
				class="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-card px-[1.05rem] text-sm font-bold tabular-nums text-strong transition-[border-color,scale] duration-150 ease-[ease] hover:border-accent active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
				aria-disabled={done !== null}
				onclick={download}
			>
				<IconArchive class="size-4.5" aria-hidden="true" />
				{done === null
					? m.brandZip({ count: found.length })
					: m.brandFound({ count: done, total: found.length })}
			</button>
			{#if done !== null}
				<progress
					class="h-[0.4rem] basis-full accent-[var(--accent)]"
					value={done}
					max={found.length}
					aria-label={m.brandRendering()}
				></progress>
			{/if}
			<p class="basis-full text-sm leading-normal text-muted">{m.brandZipText()}</p>
		</div>
	{/if}
</section>
