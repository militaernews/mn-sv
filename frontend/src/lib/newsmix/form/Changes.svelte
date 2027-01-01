<script lang="ts">
	/** What would be different after saving, each change with a way back. */
	import { flip } from 'svelte/animate';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fade } from 'svelte/transition';
	import IconUndo from '~icons/lucide/undo-2';
	import { m } from '#lib/paraglide/messages.js';

	interface Props {
		list: { key: string; label: string; from: string; to: string }[];
		onundo: (key: string) => void;
		onundoall: () => void;
	}
	let { list, onundo, onundoall }: Props = $props();
	const duration = $derived(prefersReducedMotion.current ? 0 : 180);
</script>

<h2 class="text-[1.05rem] font-extrabold leading-[1.3] text-strong">{m.nmFormChanges()}</h2>
{#if list.length}
	<ul class="mt-[0.4rem]">
		{#each list as change (change.key)}
			<li
				class="flex items-center gap-2 border-t border-line py-[0.35rem] first:border-t-0"
				animate:flip={{ duration }}
				in:fade={{ duration }}
			>
				<div class="min-w-0 flex-1">
					<strong class="text-[0.8rem] font-semibold text-muted">{change.label}</strong>
					<p class="line-clamp-3 text-[0.9rem] leading-[1.4] wrap-anywhere text-ink">
						<del class="text-muted">{change.from || m.nmNotSet()}</del>
						<span aria-hidden="true">→</span>
						<ins class="font-semibold no-underline">{change.to || m.nmNotSet()}</ins>
					</p>
				</div>
				<button
					type="button"
					class="grid size-11 flex-none place-items-center rounded-full text-strong hover:bg-accent-soft"
					aria-label={m.nmFormUndo({ field: change.label })}
					title={m.nmFormUndo({ field: change.label })}
					onclick={() => onundo(change.key)}
				>
					<IconUndo class="size-4" aria-hidden="true" />
				</button>
			</li>
		{/each}
	</ul>
	{#if list.length > 1}
		<button
			type="button"
			class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 mt-[0.4rem] px-3.5"
			onclick={onundoall}>{m.nmFormUndoAll()}</button
		>
	{/if}
{:else}
	<p class="mt-[0.3rem] text-sm text-muted">{m.nmNoChanges()}</p>
{/if}
