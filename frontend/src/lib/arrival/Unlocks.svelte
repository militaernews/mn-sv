<script lang="ts">
	/** The tools behind a pass. They light up one after the other when it arrives. */
	import type { Snippet } from 'svelte';
	import IconLock from '~icons/lucide/lock';
	import { contentLang, localeState } from '#lib/locale.svelte.js';
	import { TOOL_NEEDS } from '#lib/pricing/needs.js';

	interface Props {
		title: string;
		open: boolean;
		/** What comes with them. */
		children?: Snippet;
	}
	let { title, open, children }: Props = $props();

	const lang = $derived(contentLang(localeState.value));
	const tools = TOOL_NEEDS.flatMap(({ tool }) => tool ?? []);
</script>

<section aria-labelledby="unlocks-title">
	<h2 id="unlocks-title">{title}</h2>
	<ul class="lights">
		{#each tools as tool, index (tool.id)}
			<li style:--i={index}>
				<!-- Without an address it is no link, but stays the same element, so it can light up. -->
				<a href={open ? tool.href : undefined} class={[open && 'is-lit']}>
					<span class="picture">
						<img src={tool.image} alt="" width="48" height="48" />
						<span class="shut"><IconLock class="size-3.5" aria-hidden="true" /></span>
					</span>
					{tool.text[lang].name}
				</a>
			</li>
		{/each}
	</ul>
	{@render children?.()}
</section>

<style>
	h2 {
		font-weight: 800;
		color: var(--strong);
	}
	.lights {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.4rem;
		margin: 0.625rem -0.25rem 0;
	}
	a {
		display: grid;
		justify-items: center;
		gap: 0.4rem;
		border-radius: 0.9rem;
		padding: 0.6rem 0.25rem;
		font-size: 0.875rem;
		font-weight: 700;
		text-align: center;
		color: var(--muted);
		transition: background-color 150ms ease;
	}
	.is-lit {
		color: var(--strong);
	}
	.is-lit:hover {
		background: var(--card);
	}
	.picture {
		position: relative;
		width: 3rem;
		height: 3rem;
	}
	.picture img,
	.shut {
		transition-duration: 260ms;
		transition-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
		transition-delay: calc(var(--i) * 70ms);
	}
	.picture img {
		width: 100%;
		height: 100%;
		opacity: 0.5;
		filter: grayscale(1);
		transform: scale(0.92);
		transition-property: opacity, filter, transform;
	}
	.is-lit img {
		opacity: 1;
		filter: none;
		transform: none;
	}
	.shut {
		position: absolute;
		right: -0.25rem;
		bottom: -0.25rem;
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		transition-property: opacity, transform;
	}
	.is-lit .shut {
		opacity: 0;
		transform: scale(0.4);
	}
	@media (prefers-reduced-motion: reduce) {
		.picture img,
		.shut {
			transition: none;
		}
	}
</style>
