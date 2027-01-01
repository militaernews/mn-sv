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
	<h3 class="text-[0.95rem] font-extrabold text-strong" {id}>{title}</h3>
	<ul class="mt-3 grid gap-[0.6rem]">
		{#each shown as [label, count] (label)}
			<li class="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-[0.2rem] text-[0.85rem]">
				<span class="overflow-hidden text-ellipsis whitespace-nowrap text-ink">{label}</span>
				<span class="font-bold tabular-nums text-strong">{percent.format(count / sum)}</span>
				<span class="col-span-full h-1 rounded-[2px] bg-page-2" aria-hidden="true"
					><span
						class="block h-full min-w-[3px] rounded-[inherit] bg-accent"
						style:width="{(count / sum) * 100}%"
					></span>
				</span>
			</li>
		{/each}
	</ul>
</section>
