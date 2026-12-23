<script lang="ts">
	/** The two sides of a comparison: a searchable list for each, and a button that swaps them.
	 *  Each side keeps its colour on the whole page. */
	import IconSwap from '~icons/lucide/arrow-left-right';
	import SearchSelect from '#lib/SearchSelect.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { displayName } from '#lib/newsmix/names.js';
	import { regionFlag } from '#lib/newsmix/regions.js';

	export interface Choice {
		channelId: number;
		name: string;
		username: string | null;
		language: string | null;
		region: string | null;
	}
	interface Props {
		choices: readonly Choice[];
		/** Channel ids, empty for a side nobody picked. */
		a: string;
		b: string;
		onpick: (a: string, b: string) => void;
	}
	let { choices, a, b, onpick }: Props = $props();

	const options = $derived(
		choices.map((channel) => ({
			value: String(channel.channelId),
			label: displayName(channel.name, channel.username, channel.language),
			icon: regionFlag(channel.region) ?? undefined,
			hint: channel.username ? `@${channel.username}` : undefined,
			keywords: `${channel.name} ${channel.username ?? ''}`
		}))
	);
	/** What the other side shows cannot be picked again. */
	const without = (taken: string) =>
		options.map((option) => (option.value === taken ? { ...option, disabled: true } : option));
	const forA = $derived(without(b));
	const forB = $derived(without(a));
</script>

{#snippet field(side: 'a' | 'b', n: number)}
	<div class={['field', side]}>
		<label for="nm-versus-{side}">
			<span class="mark" aria-hidden="true"></span>{m.nmComparePick({ n: String(n) })}
		</label>
		<SearchSelect
			id="nm-versus-{side}"
			label={m.nmComparePick({ n: String(n) })}
			options={side === 'a' ? forA : forB}
			bind:value={
				() => (side === 'a' ? a : b),
				(value) => (side === 'a' ? onpick(value ?? '', b) : onpick(a, value ?? ''))
			}
		/>
	</div>
{/snippet}

<div class="picker">
	{@render field('a', 1)}
	<button
		type="button"
		class="turn"
		aria-label={m.nmCompareSwap()}
		title={m.nmCompareSwap()}
		disabled={!a && !b}
		onclick={() => onpick(b, a)}
	>
		<IconSwap class="size-4" aria-hidden="true" />
	</button>
	{@render field('b', 2)}
</div>

<style>
	.picker {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.6rem 0.75rem;
	}
	.field {
		min-width: 0;
		grid-column: 1;
	}
	label {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		margin-bottom: 0.3rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	.mark {
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 999px;
		background: var(--nm-c1);
	}
	.b .mark {
		background: var(--nm-c2);
	}
	/* Beside both fields on phones, between them from tablets on. */
	.turn {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		grid-row: 1 / 3;
		grid-column: 2;
		place-items: center;
		margin-top: 1.4rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		color: var(--strong);
		transition:
			transform 200ms ease,
			border-color 150ms ease;
	}
	.turn :global(svg) {
		transform: rotate(90deg);
	}
	.turn:hover {
		border-color: var(--accent);
	}
	.turn:active {
		transform: rotate(180deg);
	}
	.turn:disabled {
		pointer-events: none;
		opacity: 0.45;
	}
	@media (width >= 40rem) {
		.picker {
			grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
			align-items: end;
		}
		.field,
		.turn {
			grid-row: 1;
			grid-column: auto;
			margin-top: 0;
		}
		.turn :global(svg) {
			transform: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.turn {
			transition: none;
		}
		.turn:active {
			transform: none;
		}
	}
</style>
