<script lang="ts">
	import { onMount } from 'svelte';
	import IconCalendar from '~icons/lucide/calendar-days';
	import IconChevron from '~icons/lucide/chevron-down';

	interface Props {
		startDate: Date | undefined;
		endDate: Date | undefined;
	}

	let { startDate = $bindable(), endDate = $bindable() }: Props = $props();

	// cally is a browser web component (daisyUI styles it as "cally"), so it is
	// only loaded in the browser - importing it during SSR would fail.
	onMount(() => {
		void import('cally');
	});

	// Native date inputs speak yyyy-mm-dd strings; the form schema speaks Date.
	function toInputValue(date: Date | undefined): string {
		return date ? date.toISOString().slice(0, 10) : '';
	}

	function fromInputValue(value: string): Date | undefined {
		return value ? new Date(value) : undefined;
	}

	const PRESETS = [
		{ label: '7 days', days: 7 },
		{ label: '30 days', days: 30 },
		{ label: '90 days', days: 90 }
	];

	let open = $state(false);

	const pad = (n: number) => String(n).padStart(2, '0');
	const short = (date: Date) => `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.`;
	const active = $derived(!!startDate || !!endDate);
	const label = $derived(
		startDate && endDate
			? `${short(startDate)} - ${short(endDate)}`
			: startDate
				? `from ${short(startDate)}`
				: endDate
					? `until ${short(endDate)}`
					: 'Any date'
	);

	/** Fill both inputs from a quick range, or clear them. */
	function preset(days: number | null) {
		open = false;
		if (days == null) {
			startDate = undefined;
			endDate = undefined;
			return;
		}
		const end = new Date();
		startDate = new Date(end.getTime() - (days - 1) * 86_400_000);
		endDate = end;
	}

	/** A day picked in the calendar: from that day until today. */
	function pick(event: Event) {
		const value = (event.currentTarget as HTMLElement & { value?: string | string[] }).value;
		const day = Array.isArray(value) ? value[0] : value;
		if (!day) return;
		open = false;
		startDate = new Date(day);
		endDate = new Date();
	}
</script>

<details class="dropdown" bind:open>
	<summary
		class="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium flinch transition-colors {active
			? 'border-primary/40 bg-primary/10 text-primary'
			: 'border-[var(--line)] text-[var(--muted)] hover:border-primary/40 hover:text-[var(--ink)]'}"
		title="Filter results by post date"
	>
		<IconCalendar class="size-3.5" aria-hidden="true" />
		{label}
		<IconChevron class="size-3 opacity-60" aria-hidden="true" />
	</summary>
	<div
		class="dropdown-content z-30 mt-2 w-72 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3 shadow-xl"
	>
		<p class="mb-1.5 text-[0.65rem] font-bold tracking-wider text-[var(--muted)] uppercase">
			Quick range
		</p>
		<div class="flex flex-wrap gap-1">
			{#each PRESETS as item (item.days)}
				<button
					type="button"
					class="rounded-full bg-[var(--bg-2)] px-2.5 py-1 text-xs font-medium flinch transition-colors hover:bg-primary/15 hover:text-primary"
					onclick={() => preset(item.days)}>{item.label}</button
				>
			{/each}
			<button
				type="button"
				class="rounded-full px-2.5 py-1 text-xs font-medium text-[var(--muted)] flinch transition-colors hover:bg-error/10 hover:text-error"
				onclick={() => preset(null)}>Clear</button
			>
		</div>
		<div class="my-2.5 h-px bg-[var(--line)]"></div>
		<div class="grid grid-cols-2 gap-2">
			<label
				class="flex flex-col gap-1 text-[0.65rem] font-bold tracking-wider text-[var(--muted)] uppercase"
			>
				From
				<input
					type="date"
					value={toInputValue(startDate)}
					oninput={(e) => (startDate = fromInputValue(e.currentTarget.value))}
					name="startDate"
					class="w-full rounded-lg field-control px-2 py-1.5 text-xs font-normal tracking-normal normal-case"
				/>
			</label>
			<label
				class="flex flex-col gap-1 text-[0.65rem] font-bold tracking-wider text-[var(--muted)] uppercase"
			>
				Until
				<input
					type="date"
					value={toInputValue(endDate)}
					oninput={(e) => (endDate = fromInputValue(e.currentTarget.value))}
					name="endDate"
					class="w-full rounded-lg field-control px-2 py-1.5 text-xs font-normal tracking-normal normal-case"
				/>
			</label>
		</div>
		<div class="mt-2">
			<calendar-date class="block cally w-full" onchange={pick}>
				<calendar-month></calendar-month>
			</calendar-date>
		</div>
	</div>
</details>
