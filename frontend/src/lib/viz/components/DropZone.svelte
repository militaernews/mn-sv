<script lang="ts">
	/** The start: choose, drop or paste a photo or video. */
	import { onMount } from 'svelte';
	import IconPaste from '~icons/lucide/clipboard-paste';
	import IconUpload from '~icons/lucide/image-up';
	import IconLock from '~icons/lucide/lock';
	import { m } from '#lib/paraglide/messages.js';
	import { modKey } from '#lib/shortcuts.svelte.js';
	import { toasts } from '#lib/toast.svelte.js';
	import { desk } from '../desk.svelte.js';
	import Fingerprint from './Fingerprint.svelte';

	/** Something is being dragged over the page. */
	let { over }: { over: boolean } = $props();

	let file = $state<HTMLInputElement>();
	/** Not every browser lets a page read a picture from the clipboard. */
	let canPaste = $state(false);
	let keys = $state('');
	onMount(() => {
		canPaste = typeof navigator.clipboard?.read === 'function';
		keys = modKey();
	});

	async function paste() {
		try {
			for (const item of await navigator.clipboard.read()) {
				const type = item.types.find((name) => name.startsWith('image/'));
				if (type) return desk.open(await item.getType(type), m.vizPasted());
			}
			toasts.show(m.vizPasteNone(), { tone: 'info' });
		} catch {
			toasts.show(m.vizPasteBlocked({ keys: `${keys} + V` }), { tone: 'error' });
		}
	}
</script>

<section class={['zone', over && 'over']} aria-labelledby="viz-drop">
	<div class="art"><Fingerprint busy={over} label={m.vizFingerprint()} /></div>
	<div class="say">
		<h2 id="viz-drop">
			{#if over}
				{m.vizDropHere()}
			{:else}
				<span class="mouse">{m.vizDrop()}</span>
				<span class="finger">{m.vizDropTouch()}</span>
			{/if}
		</h2>
		<div class="acts">
			<button type="button" class="main" onclick={() => file?.click()}>
				<IconUpload class="size-5" aria-hidden="true" />
				{m.vizChoose()}
			</button>
			{#if canPaste}
				<button type="button" onclick={paste}>
					<IconPaste class="size-5" aria-hidden="true" />
					{m.vizPaste()}
					<kbd aria-hidden="true">{keys} V</kbd>
				</button>
			{/if}
		</div>
		<p><IconLock class="size-4" aria-hidden="true" /> {m.vizPrivacy()}</p>
	</div>
	<input
		bind:this={file}
		type="file"
		accept="image/*,video/*"
		hidden
		onchange={(event) => {
			const [chosen] = event.currentTarget.files ?? [];
			if (chosen) desk.open(chosen, chosen.name);
		}}
	/>
</section>

<style>
	.zone {
		display: grid;
		align-items: center;
		gap: 1.25rem 2.5rem;
		border: 2px dashed color-mix(in srgb, var(--accent) 45%, var(--line));
		border-radius: 1.4rem;
		background: var(--card);
		padding: 1.25rem;
		transition:
			border-color 180ms ease,
			background-color 180ms ease,
			transform 180ms ease;
	}
	.over {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent-soft) 60%, var(--card));
		transform: scale(1.01);
	}
	.art {
		width: 6.5rem;
	}
	h2 {
		font-size: 1.3rem;
		font-weight: 800;
		line-height: 1.25;
		text-wrap: balance;
		color: var(--strong);
	}
	.finger {
		display: none;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		margin-top: 0.9rem;
	}
	.acts button {
		display: inline-flex;
		min-height: 3rem;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 1.25rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			border-color 150ms,
			background-color 150ms,
			transform 150ms;
	}
	.acts button:hover {
		border-color: var(--accent);
	}
	.acts button:active {
		transform: scale(0.97);
	}
	.acts .main {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	.acts .main:hover {
		background: color-mix(in srgb, var(--accent) 88%, var(--strong));
	}
	kbd {
		border: 1px solid var(--line);
		border-radius: 0.4rem;
		background: var(--bg-2);
		padding: 0.05rem 0.4rem;
		font-family: inherit;
		font-size: 0.72rem;
		color: var(--muted);
	}
	p {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		margin-top: 0.9rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	p :global(svg) {
		flex: none;
	}
	@media (width >= 40rem) {
		.zone {
			grid-template-columns: auto minmax(0, 1fr);
			padding: 2rem 2.25rem;
		}
		.art {
			width: 10.5rem;
		}
		h2 {
			font-size: 1.6rem;
		}
	}
	@media (hover: none) {
		.mouse,
		kbd {
			display: none;
		}
		.finger {
			display: inline;
		}
	}
	@media (width < 40rem) {
		.zone {
			grid-template-columns: auto minmax(0, 1fr);
			align-items: start;
			gap: 1rem;
			border-style: solid;
			border-width: 1px;
		}
		.art {
			width: 4.5rem;
		}
		.say {
			display: contents;
		}
		h2 {
			align-self: center;
		}
		.acts,
		p {
			grid-column: 1 / -1;
			margin-top: 0;
		}
		.acts button {
			flex: 1;
			white-space: nowrap;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.zone,
		.acts button {
			transition: none;
		}
		.over,
		.acts button:active {
			transform: none;
		}
	}
</style>
