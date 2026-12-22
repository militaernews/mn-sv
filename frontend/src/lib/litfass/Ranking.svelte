<script lang="ts" module>
	import type { Result } from './types.js';

	export type Measure = 'views' | 'clicks' | 'ctr';
	export type Row = { id: string | number; name: string; href?: string } & Result;
</script>

<script lang="ts">
	/** Adverts or placements side by side, the best first. The bar shows the chosen measure. */
	import { m } from '#lib/paraglide/messages.js';
	import { ENOUGH_VIEWS } from './adList.js';

	let {
		title,
		first,
		rows,
		by,
		locale
	}: { title: string; first: string; rows: readonly Row[]; by: Measure; locale: string } = $props();

	const id = $props.id();

	/** A click rate from a handful of views says nothing, so it does not take part. */
	const counts = (row: Row) => by !== 'ctr' || row.views >= ENOUGH_VIEWS;
	const ordered = $derived(
		rows.toSorted((a, b) => Number(counts(b)) - Number(counts(a)) || b[by] - a[by])
	);
	const most = $derived(Math.max(...rows.filter(counts).map((row) => row[by]), 0.1));
	const number = $derived(new Intl.NumberFormat(locale));
	const percent = $derived(
		new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })
	);
	const COLUMNS = [
		{ id: 'views', label: m.litfassViewsSeries },
		{ id: 'clicks', label: m.litfassClicksSeries },
		{ id: 'ctr', label: m.litfassRate }
	] as const;
</script>

<section aria-labelledby={id}>
	<table>
		<caption {id}>{title}</caption>
		<thead>
			<tr>
				<th scope="col">{first}</th>
				{#each COLUMNS as { id: key, label } (key)}
					<th
						scope="col"
						class={[by === key && 'is-by']}
						aria-sort={by === key ? 'descending' : null}
					>
						{label()}
					</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each ordered as row (row.id)}
				<tr>
					<th scope="row">
						{#if row.href}<a href={row.href}>{row.name}</a>{:else}{row.name}{/if}
						{#if counts(row)}
							{#if row[by]}<i style:--share={row[by] / most} aria-hidden="true"></i>{/if}
						{:else}
							<small>{m.litfassFewViews()}</small>
						{/if}
					</th>
					{#each COLUMNS as { id: key } (key)}
						<td class={[by === key && 'is-by']}>
							{key === 'ctr' ? percent.format(row.ctr / 100) : number.format(row[key])}
						</td>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
</section>

<style>
	section {
		min-width: 0;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		padding: 1.1rem;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.9rem;
	}
	caption {
		padding-bottom: 0.4rem;
		font-size: 1.05rem;
		font-weight: 800;
		text-align: start;
		color: var(--strong);
	}
	thead th {
		padding-bottom: 0.35rem;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--muted);
	}
	thead .is-by {
		text-decoration: underline;
		text-underline-offset: 0.25rem;
		color: var(--strong);
	}
	th {
		text-align: start;
	}
	thead th:not(:first-child),
	td {
		width: 4rem;
		padding-left: 0.6rem;
		text-align: end;
		font-variant-numeric: tabular-nums;
	}
	tbody tr {
		border-top: 1px solid var(--line);
	}
	tbody th {
		padding-block: 0.55rem;
		line-height: 1.35;
		font-weight: 600;
		color: var(--strong);
		overflow-wrap: anywhere;
	}
	tbody a:hover {
		color: var(--accent);
		text-decoration: underline;
	}
	td {
		color: var(--muted);
	}
	td.is-by {
		font-weight: 800;
		color: var(--strong);
	}
	i {
		display: block;
		width: calc(var(--share) * 100%);
		min-width: 0.25rem;
		height: 0.4rem;
		margin-top: 0.35rem;
		border-radius: 0 0.25rem 0.25rem 0;
		background: var(--accent);
		transition: width 220ms ease;
	}
	small {
		display: block;
		margin-top: 0.15rem;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--muted);
	}
	@media (max-width: 34rem) {
		section {
			padding: 1rem 0.85rem;
		}
		thead th:not(:first-child),
		td {
			width: 3.4rem;
			padding-left: 0.35rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		i {
			transition: none;
		}
	}
</style>
