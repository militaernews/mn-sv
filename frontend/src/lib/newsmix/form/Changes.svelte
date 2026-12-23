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

<h2>{m.nmFormChanges()}</h2>
{#if list.length}
	<ul>
		{#each list as change (change.key)}
			<li animate:flip={{ duration }} in:fade={{ duration }}>
				<div>
					<strong>{change.label}</strong>
					<p>
						<del>{change.from || m.nmNotSet()}</del>
						<span aria-hidden="true">→</span>
						<ins>{change.to || m.nmNotSet()}</ins>
					</p>
				</div>
				<button
					type="button"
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
		<button type="button" class="nm-pill is-small" onclick={onundoall}>{m.nmFormUndoAll()}</button>
	{/if}
{:else}
	<p class="none">{m.nmNoChanges()}</p>
{/if}

<style>
	ul {
		margin-top: 0.4rem;
	}
	li {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		border-top: 1px solid var(--line);
		padding-block: 0.35rem;
	}
	li:first-child {
		border-top: 0;
	}
	div {
		min-width: 0;
		flex: 1;
	}
	strong {
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--muted);
	}
	li p {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		font-size: 0.9rem;
		line-height: 1.4;
		overflow-wrap: anywhere;
		color: var(--ink);
	}
	del {
		color: var(--muted);
	}
	ins {
		font-weight: 600;
		text-decoration: none;
	}
	li > button {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		flex: none;
		place-items: center;
		border-radius: 999px;
		color: var(--strong);
	}
	li > button:hover {
		background: var(--accent-soft);
	}
	ul + button {
		margin-top: 0.4rem;
	}
	.none {
		margin-top: 0.3rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
</style>
