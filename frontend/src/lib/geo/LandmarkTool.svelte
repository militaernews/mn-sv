<script lang="ts">
	/** "A water tower within 300 m of a church": looks through the whole visible map at once. */
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { formatDistance } from './measure.js';
	import IconPins from '~icons/lucide/map-pinned';
	import IconSearch from '~icons/lucide/search';
	import { newItem } from './board.js';
	import {
		LANDMARK_IDS,
		MOST_HITS,
		NEAR,
		WIDEST,
		findLandmarks,
		landmarkQuery,
		tooWide,
		type Landmark,
		type LandmarkId
	} from './landmarks.js';
	import { maps } from './maps.svelte.js';
	import { stage } from './stage.svelte.js';
	import { toasts } from '#lib/toast.svelte.js';

	const NAMES: Record<LandmarkId, () => string> = {
		waterTower: m.geoLmWaterTower,
		church: m.geoLmChurch,
		mosque: m.geoLmMosque,
		chimney: m.geoLmChimney,
		mast: m.geoLmMast,
		silo: m.geoLmSilo,
		windTurbine: m.geoLmWindTurbine,
		substation: m.geoLmSubstation,
		station: m.geoLmStation,
		crossing: m.geoLmCrossing,
		bridge: m.geoLmBridge,
		roundabout: m.geoLmRoundabout,
		fuel: m.geoLmFuel,
		school: m.geoLmSchool,
		hospital: m.geoLmHospital,
		stadium: m.geoLmStadium,
		monument: m.geoLmMonument,
		quarry: m.geoLmQuarry,
		airfield: m.geoLmAirfield
	};
	const options = $derived(
		LANDMARK_IDS.map((id) => ({ id, name: NAMES[id]() })).sort((a, b) =>
			a.name.localeCompare(b.name, localeState.value)
		)
	);
	let wanted = $state<LandmarkId>('waterTower');
	let near = $state<LandmarkId | ''>('');
	let metres = $state<number>(300);
	const ghost =
		'inline-flex min-h-10 cursor-pointer items-center justify-center gap-[0.45rem] rounded-[0.75rem] border border-line bg-card px-[0.8rem] text-[0.82rem] font-bold text-ink transition-[background-color,border-color,transform] duration-150 hover:border-accent hover:bg-accent-soft active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1 focus-within:outline-2 focus-within:outline-accent focus-within:outline-offset-1 disabled:cursor-default disabled:opacity-55 aria-disabled:cursor-default aria-disabled:opacity-55 [@media(pointer:coarse)]:min-h-11';
	const ghostMain =
		'inline-flex min-h-10 cursor-pointer items-center justify-center gap-[0.45rem] rounded-[0.75rem] border border-transparent bg-accent px-[0.8rem] text-[0.82rem] font-bold text-accent-ink transition-[background-color,border-color,transform] duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1 focus-within:outline-2 focus-within:outline-accent focus-within:outline-offset-1 disabled:cursor-default disabled:opacity-55 aria-disabled:cursor-default aria-disabled:opacity-55 [@media(pointer:coarse)]:min-h-11';

	let status = $state<'idle' | 'busy' | 'failed' | 'wide' | 'done'>('idle');
	let hits = $state.raw<Landmark[]>([]);
	let looking: AbortController | undefined;
	$effect(() => () => {
		looking?.abort();
		stage.hints = [];
	});

	async function look() {
		const seen = stage.seen();
		if (!seen) return;
		if (tooWide(seen)) {
			status = 'wide';
			return;
		}
		looking?.abort();
		const own = (looking = new AbortController());
		status = 'busy';
		const what = NAMES[wanted]();
		try {
			const query = landmarkQuery(seen, wanted, near ? { id: near, metres } : undefined);
			const found = await findLandmarks(query, localeState.value, own.signal);
			hits = found.slice(0, MOST_HITS);
			more = found.length > MOST_HITS;
			stage.hints = hits.map(({ id, at, name, href }) => ({
				id,
				at,
				href,
				name: name || what,
				lines: name ? [what] : []
			}));
			status = 'done';
		} catch {
			if (!own.signal.aborted) status = 'failed';
		}
	}
	let more = $state(false);

	function keepAll() {
		const items = stage.hints.map(({ at, name }) =>
			newItem('point', [at], { ...stage.look, symbol: 'question', name })
		);
		maps.change({ items: [...maps.doc.items, ...items] });
		toasts.show(m.geoAdded({ count: items.length }), {
			action: { label: m.toastUndo(), run: () => maps.undo() }
		});
	}
</script>

<div class="wish grid gap-[0.45rem]">
	<label class="grid grid-cols-[5.6rem_1fr] items-center gap-[0.6rem] text-[0.84rem]">
		<span>{m.geoLmFind()}</span>
		<select class="select select-sm w-full" bind:value={wanted}>
			{#each options as { id, name } (id)}<option value={id}>{name}</option>{/each}
		</select>
	</label>
	<label class="grid grid-cols-[5.6rem_1fr] items-center gap-[0.6rem] text-[0.84rem]">
		<span>{m.geoLmNear()}</span>
		<select class="select select-sm w-full" bind:value={near}>
			<option value="">{m.geoLmAnywhere()}</option>
			{#each options as { id, name } (id)}<option value={id}>{name}</option>{/each}
		</select>
	</label>
	{#if near}
		<label class="grid grid-cols-[5.6rem_1fr] items-center gap-[0.6rem] text-[0.84rem]">
			<span>{m.geoLmWithin()}</span>
			<select class="select select-sm w-full" bind:value={metres}>
				{#each NEAR as far (far)}
					<option value={far}>{formatDistance(far, localeState.value)}</option>
				{/each}
			</select>
		</label>
	{/if}
</div>
<button
	type="button"
	class={ghostMain}
	aria-disabled={status === 'busy'}
	onclick={() => status !== 'busy' && look()}
>
	{#if status === 'busy'}<span class="loading loading-spinner loading-sm" aria-hidden="true"></span>
	{:else}<IconSearch aria-hidden="true" />{/if}
	{status === 'busy' ? m.geoSearching() : m.geoLmSearch()}
</button>
<div role="status">
	{#if status === 'wide'}<p class="text-[0.8rem] leading-[1.45] text-muted">
			{m.geoLmWide({ distance: WIDEST })}
		</p>
	{:else if status === 'failed'}<p class="text-[0.8rem] leading-[1.45] text-muted">
			{m.geoLmFailed()}
		</p>
	{:else if status === 'done'}
		<p class="text-[0.8rem] leading-[1.45] text-muted">
			{!hits.length
				? m.geoLmNone()
				: more
					? m.geoLmMore({ count: MOST_HITS })
					: m.geoLmHits({ count: hits.length })}
		</p>
	{/if}
</div>
{#if status === 'done' && hits.length}
	<ol class="grid max-h-[17rem] overflow-y-auto overscroll-contain">
		{#each stage.hints.slice(0, 40) as hint, i (hint.id)}
			<li>
				<button
					type="button"
					class="flex min-h-10 w-full items-center gap-[0.6rem] rounded-[0.7rem] px-[0.4rem] py-[0.2rem] text-left text-[0.84rem] transition-colors duration-150 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px]"
					onclick={() => {
						stage.info = {
							at: hint.at,
							title: hint.name,
							lines: hint.lines ?? [],
							href: hint.href
						};
						stage.goTo({ lat: hint.at[1], lng: hint.at[0] }, 17);
					}}
				>
					<b
						class="min-w-[1.7rem] rounded-full bg-page-2 px-[0.3rem] py-[0.1rem] text-center text-[0.74rem]"
						>{i + 1}</b
					><span class="truncate">{hint.name}</span>
				</button>
			</li>
		{/each}
	</ol>
	{#if hits.length <= 60}
		<button type="button" class={ghost} onclick={keepAll}>
			<IconPins aria-hidden="true" />{m.geoLmKeep()}
		</button>
	{/if}
{/if}
