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

<div class="wish">
	<label>
		<span>{m.geoLmFind()}</span>
		<select class="select select-sm w-full" bind:value={wanted}>
			{#each options as { id, name } (id)}<option value={id}>{name}</option>{/each}
		</select>
	</label>
	<label>
		<span>{m.geoLmNear()}</span>
		<select class="select select-sm w-full" bind:value={near}>
			<option value="">{m.geoLmAnywhere()}</option>
			{#each options as { id, name } (id)}<option value={id}>{name}</option>{/each}
		</select>
	</label>
	{#if near}
		<label>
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
	class="ghost main"
	aria-disabled={status === 'busy'}
	onclick={() => status !== 'busy' && look()}
>
	{#if status === 'busy'}<span class="loading loading-spinner loading-sm" aria-hidden="true"></span>
	{:else}<IconSearch aria-hidden="true" />{/if}
	{status === 'busy' ? m.geoSearching() : m.geoLmSearch()}
</button>
<div role="status">
	{#if status === 'wide'}<p class="quiet">{m.geoLmWide({ distance: WIDEST })}</p>
	{:else if status === 'failed'}<p class="quiet">{m.geoLmFailed()}</p>
	{:else if status === 'done'}
		<p class="quiet">
			{!hits.length
				? m.geoLmNone()
				: more
					? m.geoLmMore({ count: MOST_HITS })
					: m.geoLmHits({ count: hits.length })}
		</p>
	{/if}
</div>
{#if status === 'done' && hits.length}
	<ol>
		{#each stage.hints.slice(0, 40) as hint, i (hint.id)}
			<li>
				<button
					type="button"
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
					<b>{i + 1}</b><span>{hint.name}</span>
				</button>
			</li>
		{/each}
	</ol>
	{#if hits.length <= 60}
		<button type="button" class="ghost" onclick={keepAll}>
			<IconPins aria-hidden="true" />{m.geoLmKeep()}
		</button>
	{/if}
{/if}

<style>
	.wish {
		display: grid;
		gap: 0.45rem;
	}
	label {
		display: grid;
		grid-template-columns: 5.6rem 1fr;
		align-items: center;
		gap: 0.6rem;
		font-size: 0.84rem;
	}
	ol {
		display: grid;
		max-height: 17rem;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	li button {
		display: flex;
		width: 100%;
		min-height: 2.5rem;
		align-items: center;
		gap: 0.6rem;
		padding: 0.2rem 0.4rem;
		border-radius: 0.7rem;
		font-size: 0.84rem;
		text-align: left;
		transition: background-color 150ms;
	}
	li button:hover {
		background: var(--accent-soft);
	}
	li button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	b {
		min-width: 1.7rem;
		padding: 0.1rem 0.3rem;
		border-radius: 999px;
		background: var(--bg-2);
		font-size: 0.74rem;
		text-align: center;
	}
	li span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
