<script lang="ts">
	/** Results to take along: the whole value is always readable, and a tap copies it. */
	import IconCheck from '~icons/lucide/check';
	import IconCopy from '~icons/lucide/copy';
	import { m } from '../paraglide/messages.js';
	import { copyText } from '../toast.svelte.js';

	export interface Row {
		id: string;
		label: string;
		value: string;
		/** What lands in the clipboard when it is not the value itself. */
		copy?: string;
	}
	let { rows }: { rows: Row[] } = $props();

	let copied = $state('');
	let timer: ReturnType<typeof setTimeout>;

	async function copy({ id, value, copy: text = value }: Row) {
		if (!(await copyText(text, m.convCopied(), m.toastCopyFailed()))) return;
		copied = id;
		clearTimeout(timer);
		timer = setTimeout(() => (copied = ''), 1600);
	}
</script>

<ul>
	{#each rows as row (row.id)}
		<li>
			<button type="button" onclick={() => copy(row)}>
				<span class="name">{row.label}</span>
				<span class="value">{row.value}</span>
				<span class={['mark', copied === row.id && 'is-done']}>
					{#if copied === row.id}
						<IconCheck class="size-4" aria-hidden="true" />
					{:else}
						<IconCopy class="size-4" aria-hidden="true" />
					{/if}
					<span class="sr-only">{m.convCopy()}</span>
				</span>
			</button>
		</li>
	{/each}
</ul>

<style>
	ul {
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 1rem;
	}
	li + li {
		border-top: 1px solid var(--line);
	}
	button {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		column-gap: 0.75rem;
		width: 100%;
		min-height: 3rem;
		padding: 0.55rem 0.9rem;
		text-align: left;
		transition: background-color 150ms ease;
	}
	button:hover {
		background: var(--accent-soft);
	}
	button:active {
		background: var(--ring);
	}
	button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -3px;
		border-radius: 0.95rem;
	}
	.name {
		grid-column: 1;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	.value {
		grid-column: 1;
		font-family: ui-monospace, monospace;
		font-size: 0.95rem;
		color: var(--strong);
		overflow-wrap: anywhere;
	}
	.mark {
		grid-column: 2;
		grid-row: 1 / span 2;
		color: var(--muted);
		transition:
			color 150ms ease,
			transform 150ms ease;
	}
	button:hover .mark {
		color: var(--accent);
	}
	.is-done {
		color: var(--accent);
		animation: pop 260ms ease-out;
	}
	@keyframes pop {
		40% {
			transform: scale(1.3);
		}
	}
	@media (min-width: 40rem) {
		button {
			grid-template-columns: 11rem minmax(0, 1fr) auto;
		}
		.name,
		.value {
			grid-column: auto;
		}
		.mark {
			grid-column: 3;
			grid-row: 1;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		button,
		.mark {
			transition: none;
		}
		.is-done {
			animation: none;
		}
	}
</style>
