<script lang="ts">
	/** The radar of the login page. It stands still until there is something to look for, sweeps
	 *  while the page waits for a sign-in and shows a tick once somebody is signed in. */
	import IconCheck from '~icons/lucide/check';
	import type { Target } from './target.js';

	interface Props {
		mode: 'still' | 'looking' | 'found';
		/** The page behind the sign-in, docked at the edge. */
		target?: Pick<Target, 'image' | 'icon'> | null;
	}
	let { mode, target = null }: Props = $props();
	const Icon = $derived(target?.icon);
</script>

<div class={['login-emblem', mode]} aria-hidden="true">
	<span class="orbit"></span>
	<span class="orbit inner"></span>
	{#if mode === 'looking'}
		<span class="sweep"></span>
		<span class="echo"></span>
	{/if}
	<img src="/img/channels/MilitaerNews.webp" alt="" width="64" height="64" class="face" />
	{#if mode === 'found'}
		<span class="docked done"><IconCheck /></span>
	{:else if target}
		<span class="docked">
			{#if target.image}
				<img src={target.image} alt="" width="40" height="40" />
			{:else if Icon}
				<Icon />
			{/if}
		</span>
	{/if}
</div>

<style>
	.login-emblem {
		--size: 6rem;
		position: relative;
		display: grid;
		flex: none;
		place-items: center;
		width: var(--size);
		height: var(--size);
	}
	.orbit,
	.sweep,
	.echo {
		position: absolute;
		inset: 0;
		border-radius: 50%;
	}
	.orbit {
		border: 1px solid color-mix(in oklab, var(--accent) 22%, transparent);
	}
	.orbit.inner {
		inset: 11%;
		border-style: dashed;
		border-color: color-mix(in oklab, var(--accent) 40%, transparent);
	}
	.sweep {
		background: conic-gradient(
			transparent 270deg,
			color-mix(in oklab, var(--accent) 45%, transparent)
		);
		animation: turn 2.4s linear infinite;
	}
	.echo {
		inset: 18%;
		border: 1.5px solid var(--accent);
		animation: echo 2.4s ease-out infinite;
	}
	.face {
		position: relative;
		width: 64%;
		height: 64%;
		border-radius: 50%;
		object-fit: cover;
		box-shadow: 0 0.5rem 1.25rem -0.5rem rgb(0 0 0 / 0.5);
	}
	.docked {
		position: absolute;
		right: -4%;
		bottom: -2%;
		display: grid;
		place-items: center;
		width: 40%;
		height: 40%;
		border: 3px solid var(--dock-line, var(--card));
		border-radius: 50%;
		background: var(--accent-soft);
		color: var(--accent);
		font-size: calc(var(--size) * 0.2);
		animation: dock 220ms ease-out both;
	}
	.docked img {
		width: 100%;
		height: 100%;
		border-radius: 50%;
		object-fit: cover;
	}
	.docked.done {
		background: var(--accent);
		color: var(--accent-ink);
	}
	@keyframes turn {
		to {
			transform: rotate(1turn);
		}
	}
	@keyframes echo {
		from {
			opacity: 0.8;
		}
		to {
			opacity: 0;
			transform: scale(1.7);
		}
	}
	@keyframes dock {
		from {
			opacity: 0;
			transform: scale(0.6);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sweep,
		.echo,
		.docked {
			animation: none;
		}
	}
</style>
