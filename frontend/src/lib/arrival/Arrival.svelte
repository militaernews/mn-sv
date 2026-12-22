<script lang="ts">
	/** The page behind a link somebody was sent: what it is about and the one thing to do next,
	 *  and beside it what that opens. */
	import type { Snippet } from 'svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';

	interface Props {
		title: string;
		lead?: Snippet;
		picture: Snippet;
		/** The picture is the point of the page and stands above the title. */
		tall?: boolean;
		children: Snippet;
		/** Beside the rest, below it on phones. */
		aside?: Snippet;
	}
	let { title, lead, picture, tall = false, children, aside }: Props = $props();

	let heading: HTMLHeadingElement;
	/** For a page that turns into its result: whoever listens hears the new title. */
	export function announce() {
		heading.focus({ preventScroll: true });
	}
</script>

<main class="arrival">
	<div class={['leaf', aside && 'is-split']}>
		<div class="front">
			<header class={[tall && 'is-tall']}>
				{@render picture()}
				<div class="words">
					<h1 bind:this={heading} tabindex="-1">{title}</h1>
					{#if lead}<div class="lead">{@render lead()}</div>{/if}
				</div>
			</header>
			{@render children()}
		</div>
		{#if aside}<div class="side">{@render aside()}</div>{/if}
	</div>
	<SiteFooter />
</main>

<style>
	.arrival {
		container-type: inline-size;
		width: min(100%, 62rem);
		margin-inline: auto;
		padding: 1.25rem 1rem 2rem;
	}
	.leaf {
		overflow: hidden;
		width: min(100%, 34rem);
		margin-inline: auto;
		border: 1px solid var(--line);
		border-radius: 1.375rem;
		background: var(--card);
	}
	.front {
		display: grid;
		gap: 1.375rem;
		align-content: start;
		min-width: 0;
		padding: 1.25rem;
	}
	header {
		display: flex;
		align-items: center;
		gap: 1rem;
	}
	.is-tall {
		flex-direction: column;
		gap: 0.75rem;
		text-align: center;
	}
	.words {
		min-width: 0;
	}
	h1 {
		/* Greetings and sentences: the display font has no punctuation. */
		font-family: var(--font-sans);
		font-size: clamp(1.5rem, 1.2rem + 1.6vw, 2.1rem);
		font-weight: 800;
		line-height: 1.2;
		color: var(--strong);
		outline: none;
		overflow-wrap: anywhere;
	}
	.lead {
		margin-top: 0.25rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.lead :global(strong) {
		color: var(--strong);
	}
	.side {
		padding: 1.25rem;
		border-top: 1px solid var(--line);
		background: var(--bg-2);
	}
	/* Beside the picture there is room for a title on phones, not for sentences. */
	@container (max-width: 30rem) {
		header:not(.is-tall) {
			display: grid;
			grid-template-columns: auto minmax(0, 1fr);
			row-gap: 0.75rem;
		}
		header:not(.is-tall) .words {
			display: contents;
		}
		header:not(.is-tall) .lead {
			grid-column: 1 / -1;
			margin-top: 0;
		}
	}
	@container (max-width: 21rem) {
		.leaf {
			margin-inline: -0.375rem;
			width: calc(100% + 0.75rem);
		}
		.front,
		.side {
			padding: 1rem 0.875rem;
		}
	}
	@container (min-width: 44rem) {
		.front,
		.side {
			padding: 2rem;
		}
		.is-split {
			display: grid;
			grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
			width: 100%;
		}
		.is-split .side {
			border-top: 0;
			border-left: 1px solid var(--line);
		}
	}
</style>
