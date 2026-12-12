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

<div class="flex min-w-0 gap-1.5">
	<details class="dropdown dropdown-end shrink-0" bind:open>
		<summary
			class="btn btn-ghost btn-xs h-full min-h-0 rounded-full border border-[var(--line)] bg-transparent px-2.5"
			title="Quick date range"
		>
			<IconCalendar class="size-3.5" aria-hidden="true" />
			<IconChevron class="hidden size-3 sm:block" aria-hidden="true" />
		</summary>
		<div
			class="dropdown-content z-20 mt-1 w-60 rounded-box border border-base-300 bg-base-100 p-1 shadow-lg"
		>
			<ul class="menu w-full p-0">
				{#each PRESETS as item (item.days)}
					<li><button type="button" onclick={() => preset(item.days)}>{item.label}</button></li>
				{/each}
				<li><button type="button" onclick={() => preset(null)}>Clear</button></li>
			</ul>
			<div class="divider my-1"></div>
			<calendar-date class="block cally px-2 pb-1" onchange={pick}>
				<calendar-month></calendar-month>
			</calendar-date>
		</div>
	</details>
	<div class="relative min-w-0 flex-1">
		<input
			type="date"
			value={toInputValue(startDate)}
			oninput={(e) => (startDate = fromInputValue(e.currentTarget.value))}
			name="startDate"
			title="From"
			class="w-full min-w-0 rounded-full field-control px-3 py-2 text-xs {startDate
				? ''
				: 'text-transparent'}"
		/>
		{#if !startDate}
			<span
				class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs text-base-content/60"
			>
				From
			</span>
		{/if}
	</div>
	<div class="relative min-w-0 flex-1">
		<input
			type="date"
			value={toInputValue(endDate)}
			oninput={(e) => (endDate = fromInputValue(e.currentTarget.value))}
			name="endDate"
			title="Until"
			class="w-full min-w-0 rounded-full field-control px-3 py-2 text-xs {endDate
				? ''
				: 'text-transparent'}"
		/>
		{#if !endDate}
			<span
				class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs text-base-content/60"
			>
				Until
			</span>
		{/if}
	</div>
</div>
