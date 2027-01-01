<script lang="ts">
	/** What a gift code gives, to how many people and when: the fields of both forms. */
	import { browser } from '$app/env';
	import { m } from '#lib/paraglide/messages.js';
	import ChoiceCards from './ChoiceCards.svelte';
	import DaysField from './DaysField.svelte';
	import PresetField from './PresetField.svelte';
	import { localInput, localTime, wrongWindow, type GiftDraft } from './gifts.js';
	import { daysText, giftName } from './labels.js';

	let {
		draft = $bindable(),
		limit,
		uses = 0
	}: {
		draft: GiftDraft;
		/** App opens a Pro pass allows within 24 hours. */
		limit: number;
		/** How many people have claimed it already. */
		uses?: number;
	} = $props();

	const own = $props.id();
	const kinds = $derived([
		{ value: 'pro', label: giftName('pro'), text: m.pricingProText({ limit }) },
		{ value: 'max', label: giftName('max'), text: m.pricingMaxText() },
		{ value: 'reset', label: giftName('reset'), text: m.adminGiftResetText() }
	]);
	const places = $derived([
		{ value: 1, label: m.adminGiftOne() },
		{ value: 10, label: '10' },
		{ value: 100, label: '100' },
		{ value: 0, label: m.adminGiftEverybody() }
	]);

	/** The end keeps its distance when the start moves. */
	let span = $state<number | null>(null);
	function lasts(days: number | null) {
		span = days;
		draft.until = days ? localInput((localTime(draft.from) ?? Date.now()) + days * 86_400_000) : '';
	}

	const from = $derived(localTime(draft.from));
	const until = $derived(localTime(draft.until));
	const reversed = $derived(wrongWindow({ validFrom: from, validUntil: until }));
	/** Read once in the browser: a clock that moves on would not change what the form says. */
	const now = browser ? Date.now() : Infinity;
	const problem = $derived(
		reversed
			? m.adminGiftsInvalidWindow()
			: until !== null && until < now && browser
				? m.adminGiftPast()
				: ''
	);
	const zone = browser ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC';
	/** The browser refuses to send an end before the start. */
	const check = (node: HTMLInputElement) =>
		node.setCustomValidity(reversed ? m.adminGiftsInvalidWindow() : '');
</script>

<div class="grid gap-[1.1rem]">
	<ChoiceCards name="kind" label={m.adminGiftsKind()} options={kinds} bind:value={draft.kind} row />

	<div
		class="grid grid-cols-[repeat(auto-fit,minmax(min(13rem,100%),1fr))] items-start gap-x-5 gap-y-4"
	>
		{#if draft.kind !== 'reset'}
			<DaysField bind:value={draft.days} label={m.adminGiftsDays()} presets={[7, 30, 90]} />
		{/if}
		<PresetField
			bind:value={draft.maxUses}
			name="maxUses"
			label={m.adminGiftsMaxUses()}
			min={0}
			max={1_000_000}
			presets={places}
			problem={uses && draft.maxUses && draft.maxUses <= uses
				? m.adminGiftBelow({ count: uses })
				: undefined}
		/>
	</div>

	<div>
		<div
			class="grid grid-cols-[repeat(auto-fit,minmax(min(13rem,100%),1fr))] items-start gap-x-5 gap-y-4"
		>
			<label class="block text-[0.8125rem]">
				<span class="mb-1 block font-bold text-strong">{m.adminGiftsValidFrom()}</span>
				<input
					name="validFrom"
					class="w-full min-h-11 rounded-xl border border-line bg-page-2 px-3 py-2 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
					type="datetime-local"
					bind:value={draft.from}
					onchange={() => span && lasts(span)}
				/>
			</label>
			<label class="block text-[0.8125rem]">
				<span class="mb-1 block font-bold text-strong">{m.adminGiftsValidUntil()}</span>
				<input
					name="validUntil"
					class="w-full min-h-11 rounded-xl border border-line bg-page-2 px-3 py-2 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
					type="datetime-local"
					bind:value={draft.until}
					oninput={() => (span = null)}
					aria-describedby="{own}-window"
					{@attach check}
				/>
			</label>
		</div>
		<div
			class="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted"
			role="group"
			aria-label={m.adminGiftsWindow()}
		>
			<button
				type="button"
				class="relative min-h-8 rounded-full border border-line px-[0.7rem] py-[0.1rem] font-bold transition-[border-color,color,transform] duration-150 ease-[ease] after:absolute after:inset-x-[-0.1rem] after:inset-y-[-0.375rem] after:content-[''] hover:border-accent hover:text-accent active:scale-[0.96] aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
				aria-pressed={!draft.until}
				onclick={() => lasts(null)}
			>
				{m.adminGiftNoEnd()}
			</button>
			{#each [7, 30] as days (days)}
				<button
					type="button"
					class="relative min-h-8 rounded-full border border-line px-[0.7rem] py-[0.1rem] font-bold transition-[border-color,color,transform] duration-150 ease-[ease] after:absolute after:inset-x-[-0.1rem] after:inset-y-[-0.375rem] after:content-[''] hover:border-accent hover:text-accent active:scale-[0.96] aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
					aria-pressed={span === days && Boolean(draft.until)}
					onclick={() => lasts(days)}
				>
					{daysText(days)}
				</button>
			{/each}
			<span
				id="{own}-window"
				class={[
					'empty:hidden',
					problem && 'text-[color-mix(in_oklab,var(--color-error)_70%,var(--strong))]'
				]}
			>
				{problem || m.adminGiftZone({ zone })}
			</span>
		</div>
	</div>
</div>
