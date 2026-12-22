<script lang="ts">
	/** Parts of a whole as a short list of bars; what does not fit is summed up. */
	import { localeState } from '../locale.svelte.js';
	import { m } from '../paraglide/messages.js';

	interface Props {
		id: string;
		title: string;
		rows: { label: string; count: number }[];
	}
	let { id, title, rows }: Props = $props();

	const FIRST = 5;
	const sum = $derived(rows.reduce((total, { count }) => total + count, 0));
	const shown = $derived.by(() => {
		// Several values can have the same name, such as everything unknown.
		const named = new Map<string, number>();
		for (const { label, count } of rows) named.set(label, (named.get(label) ?? 0) + count);
		const list = [...named].sort((a, b) => b[1] - a[1]);
		const rest = list.length > FIRST + 1 ? list.splice(FIRST) : [];
		const others = rest.reduce((total, [, count]) => total + count, 0);
		return others ? [...list, [m.intelOthers(), others] as const] : list;
	});
	const percent = $derived(
		new Intl.NumberFormat(localeState.value, { style: 'percent', maximumFractionDigits: 0 })
	);
</script>

<section aria-labelledby={id}>
	<h3 {id}>{title}</h3>
	<ul>
		{#each shown as [label, count] (label)}
			<li>
				<span class="what">{label}</span>
				<span class="share">{percent.format(count / sum)}</span>
				<span class="bar" aria-hidden="true"
					><span style:width="{(count / sum) * 100}%"></span></span
				>
			</li>
		{/each}
	</ul>
</section>

<style>
	h3 {
		font-size: 0.95rem;
		font-weight: 800;
		color: var(--strong);
	}
	ul {
		display: grid;
		gap: 0.6rem;
		margin-top: 0.75rem;
	}
	li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 0.2rem 0.75rem;
		font-size: 0.85rem;
	}
	.what {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--ink);
	}
	.share {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.bar {
		height: 4px;
		grid-column: 1 / -1;
		border-radius: 2px;
		background: var(--bg-2);
	}
	.bar span {
		display: block;
		height: 100%;
		min-width: 3px;
		border-radius: inherit;
		background: var(--accent);
	}
</style>
