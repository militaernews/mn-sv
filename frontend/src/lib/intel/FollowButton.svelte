<script lang="ts">
	/** Puts a country on the reader's own list, or takes it off. */
	import { onMount } from 'svelte';
	import IconStar from '~icons/lucide/star';
	import { m } from '../paraglide/messages.js';
	import { toasts } from '../toast.svelte.js';
	import { MOST_FOLLOWED, followed } from './followed.svelte.js';

	interface Props {
		code: string;
		name: string;
		/** The newest report of the country, which counts as seen. */
		at?: number;
		/** Only the star, where the name of the country stands right beside it. */
		bare?: boolean;
	}
	let { code, name, at = 0, bare = false }: Props = $props();

	onMount(() => followed.ensureLoaded());
	const on = $derived(followed.has(code));

	function toggle(event: MouseEvent) {
		event.preventDefault();
		if (!followed.toggle(code, at)) toasts.show(m.intelFollowFull({ count: MOST_FOLLOWED }));
	}
</script>

<button
	type="button"
	class={['follow', bare && 'bare', on && 'on']}
	aria-pressed={on}
	aria-label="{m.intelFollow()}: {name}"
	title={on ? m.intelFollowing() : m.intelFollow()}
	onclick={toggle}
>
	{#key on}<span class="star"><IconStar class="size-4" aria-hidden="true" /></span>{/key}
	{#if !bare}{on ? m.intelFollowing() : m.intelFollow()}{/if}
</button>

<style>
	.follow {
		display: inline-flex;
		min-height: 2.75rem;
		flex: none;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 1rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			background-color 150ms ease,
			color 150ms ease;
	}
	.follow:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.on {
		border-color: color-mix(in srgb, var(--accent) 45%, transparent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.on .star :global(svg) {
		fill: currentColor;
	}
	.bare {
		width: 2.75rem;
		border-color: transparent;
		background: transparent;
		padding: 0;
		color: var(--muted);
	}
	.bare.on {
		color: var(--accent);
	}
	.star {
		display: grid;
	}
	@media (prefers-reduced-motion: no-preference) {
		.on .star {
			animation: pop 260ms cubic-bezier(0.3, 1.6, 0.6, 1);
		}
	}
	@keyframes pop {
		from {
			transform: scale(0.5);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.follow {
			transition: none;
		}
	}
</style>
