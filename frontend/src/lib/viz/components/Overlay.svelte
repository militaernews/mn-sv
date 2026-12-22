<script lang="ts">
	/** The searched picture on top of the found one, with an edge between them to slide. */
	import IconMove from '~icons/lucide/move-horizontal';
	import { m } from '#lib/paraglide/messages.js';

	interface Props {
		mine: string;
		theirs: string;
		/** Describes the found picture. */
		alt: string;
	}
	let { mine, theirs, alt }: Props = $props();
	let cut = $state(50);
</script>

<div class="pair" style:--cut="{cut}%">
	<img src={theirs} {alt} draggable="false" />
	<img class="mine" src={mine} alt={m.vizPicture()} draggable="false" />
	<span class="edge" aria-hidden="true"><IconMove class="size-4" /></span>
	<span class="tag" aria-hidden="true">{m.vizYours()}</span>
	<span class="tag right" aria-hidden="true">{m.vizTheirs()}</span>
	<input type="range" min="0" max="100" bind:value={cut} aria-label={m.vizCompareSlide()} />
</div>

<style>
	.pair {
		position: relative;
		display: grid;
		overflow: clip;
		border-radius: 0.9rem;
		background: #0b1220;
		user-select: none;
	}
	.pair > img {
		grid-area: 1 / 1;
		width: 100%;
		height: min(24rem, 52dvh);
		object-fit: contain;
	}
	.mine {
		clip-path: inset(0 calc(100% - var(--cut)) 0 0);
	}
	.edge {
		position: absolute;
		top: 0;
		bottom: 0;
		left: var(--cut);
		display: grid;
		width: 2px;
		place-items: center;
		background: #ffffff;
		pointer-events: none;
		translate: -50% 0;
	}
	.edge > :global(svg) {
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 999px;
		background: #ffffff;
		padding: 0.45rem;
		color: #0b1220;
		box-shadow: 0 2px 10px rgb(0 0 0 / 0.35);
	}
	.tag {
		position: absolute;
		bottom: 0.6rem;
		left: 0.6rem;
		border-radius: 999px;
		background: rgb(11 18 32 / 0.75);
		padding: 0.2rem 0.6rem;
		font-size: 0.75rem;
		font-weight: 700;
		color: #ffffff;
		pointer-events: none;
	}
	.right {
		right: 0.6rem;
		left: auto;
	}
	input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		appearance: none;
		background: transparent;
		cursor: ew-resize;
		opacity: 0;
		touch-action: pan-y;
	}
	.pair:has(input:focus-visible) {
		outline: 3px solid var(--accent);
		outline-offset: 2px;
	}
</style>
