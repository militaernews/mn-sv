<script lang="ts">
	/** The contents of a guide on small screens: a bar that stays below the site header, names
	 *  the section being read and shows how far one has come. */
	import IconChevronDown from '~icons/lucide/chevron-down';
	import IconListTree from '~icons/lucide/list-tree';
	import DocContents from './DocContents.svelte';
	import { m } from './paraglide/messages.js';
	import type { TocEntry } from './server/content/docs.js';

	let {
		toc,
		active,
		progress
	}: {
		toc: TocEntry[];
		active: string;
		/** 0 to 1. */
		progress: number;
	} = $props();

	const section = $derived(toc.find((entry) => entry.id === active)?.text);
	const started = $derived(progress > 0.01);

	let bar = $state<HTMLElement>();
	let panel = $state<HTMLElement>();
	let open = $state(false);
	let place = $state('');

	/** The panel lives in the top layer, so it is placed below the bar when it opens. */
	function updatePlace() {
		if (!bar) return;
		const box = bar.getBoundingClientRect();
		place = `top:${box.bottom + 6}px;left:${box.left}px;width:${box.width}px;max-height:${Math.max(160, window.innerHeight - box.bottom - 24)}px`;
	}

	function beforeToggle(event: ToggleEvent) {
		if (event.newState !== 'open' || !bar) return;
		updatePlace();
	}

	$effect(() => {
		if (!open) return;
		const onMove = () => updatePlace();
		window.addEventListener('resize', onMove);
		window.addEventListener('scroll', onMove, { passive: true });
		return () => {
			window.removeEventListener('resize', onMove);
			window.removeEventListener('scroll', onMove);
		};
	});
</script>

<div class="bar" bind:this={bar}>
	<button
		type="button"
		popovertarget="doc-contents"
		aria-controls="doc-contents"
		aria-expanded={open}
	>
		<IconListTree class="size-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
		<span class="now">
			{#key started ? section : ''}
				<span class="name">{started && section ? section : m.docsOnThisPage()}</span>
			{/key}
		</span>
		{#if started}
			<span class="percent" aria-hidden="true">{Math.round(progress * 100)}%</span>
		{/if}
		<IconChevronDown
			class={['size-4 shrink-0 transition-transform', open && 'rotate-180']}
			aria-hidden="true"
		/>
	</button>
	<span class="line" style:transform="scaleX({progress})" aria-hidden="true"></span>
</div>

<nav
	bind:this={panel}
	id="doc-contents"
	popover
	class="panel"
	aria-label={m.docsOnThisPage()}
	style={place}
	onbeforetoggle={beforeToggle}
	ontoggle={(event) => (open = event.newState === 'open')}
>
	<DocContents {toc} {active} onpick={() => panel?.hidePopover()} />
</nav>

<style>
	.bar {
		position: sticky;
		top: calc(var(--site-header) + 0.5rem);
		z-index: 20;
		margin-top: 1.5rem;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		background: var(--bg-glass);
		backdrop-filter: blur(14px);
	}
	button {
		display: flex;
		width: 100%;
		min-height: 2.875rem;
		align-items: center;
		gap: 0.6rem;
		padding-inline: 0.9rem;
		text-align: left;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
	}
	button:focus-visible {
		outline-offset: -3px;
		border-radius: 0.9rem;
	}
	.now {
		min-width: 0;
		flex: 1;
	}
	.name {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.percent {
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.line {
		position: absolute;
		inset: auto 0 0;
		height: 2px;
		background: var(--accent);
		transform-origin: 0 50%;
	}
	.panel {
		position: fixed;
		inset: auto;
		margin: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 1rem;
		color: var(--ink);
		box-shadow: 0 18px 50px rgb(0 0 0 / 0.28);
	}
	@media (any-pointer: coarse) {
		/* Fingers need more room than the wide screen's column. */
		.panel :global(a) {
			padding-block: 0.65rem;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.name {
			animation: name-in 200ms ease-out;
		}
		.panel {
			opacity: 0;
			transform: translateY(-6px);
			transition:
				opacity 160ms ease-out,
				transform 160ms ease-out,
				overlay 160ms allow-discrete,
				display 160ms allow-discrete;
		}
		.panel:popover-open {
			opacity: 1;
			transform: none;
		}
		@starting-style {
			.panel:popover-open {
				opacity: 0;
				transform: translateY(-6px);
			}
		}
	}
	@keyframes name-in {
		from {
			opacity: 0;
			transform: translateY(5px);
		}
	}
</style>
