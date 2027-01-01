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

<section
	aria-labelledby={id}
	class="min-w-0 rounded-[1.25rem] border border-line bg-card p-[1.1rem] max-[34rem]:px-[0.85rem] max-[34rem]:py-4"
>
	<table class="w-full border-collapse text-[0.9rem]">
		<caption {id} class="pb-[0.4rem] text-start text-[1.05rem] font-extrabold text-strong"
			>{title}</caption
		>
		<thead>
			<tr>
				<th scope="col" class="pb-[0.35rem] text-start text-xs font-semibold text-muted">{first}</th
				>
				{#each COLUMNS as { id: key, label } (key)}
					<th
						scope="col"
						class={[
							'w-16 pb-[0.35rem] pl-[0.6rem] text-end text-xs font-semibold [font-variant-numeric:tabular-nums] max-[34rem]:w-[3.4rem] max-[34rem]:pl-[0.35rem]',
							by === key && 'is-by underline underline-offset-[0.25rem]',
							by === key ? 'text-strong' : 'text-muted'
						]}
						aria-sort={by === key ? 'descending' : null}
					>
						{label()}
					</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each ordered as row (row.id)}
				<tr class="border-t border-line">
					<th
						scope="row"
						class="py-[0.55rem] text-start leading-[1.35] font-semibold text-strong [overflow-wrap:anywhere]"
					>
						{#if row.href}<a href={row.href} class="hover:text-accent hover:underline">{row.name}</a
							>{:else}{row.name}{/if}
						{#if counts(row)}
							{#if row[by]}<i
									class="mt-[0.35rem] block h-[0.4rem] min-w-1 w-[calc(var(--share)*100%)] rounded-r-[0.25rem] bg-accent transition-[width] duration-[220ms] ease-[ease] motion-reduce:transition-none"
									style:--share={row[by] / most}
									aria-hidden="true"
								></i>{/if}
						{:else}
							<small class="mt-[0.15rem] block text-xs font-medium text-muted"
								>{m.litfassFewViews()}</small
							>
						{/if}
					</th>
					{#each COLUMNS as { id: key } (key)}
						<td
							class={[
								'w-16 pl-[0.6rem] text-end [font-variant-numeric:tabular-nums] max-[34rem]:w-[3.4rem] max-[34rem]:pl-[0.35rem]',
								by === key ? 'is-by font-extrabold text-strong' : 'text-muted'
							]}
						>
							{key === 'ctr' ? percent.format(row.ctr / 100) : number.format(row[key])}
						</td>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
</section>
