<script lang="ts">
	/** The chosen item while its panel is out of sight: name, edit, delete. */
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import IconEdit from '~icons/lucide/pencil';
	import IconTrash from '~icons/lucide/trash-2';
	import IconX from '~icons/lucide/x';
	import { discard } from './actions.js';
	import { formatPoint } from './coords.js';
	import MarkShapes from './MarkShapes.svelte';
	import { legendSample } from './picture.js';
	import { sizeText } from './scene.js';
	import { stage } from './stage.svelte.js';
	import { ICONS } from './symbols.js';

	const item = $derived(stage.item);
	const about = $derived(
		item &&
			(item.kind === 'point'
				? formatPoint(item.points[0][1], item.points[0][0], stage.format, 4)
				: sizeText(item, localeState.value))
	);
</script>

{#if item}
	<div class="quick" role="group" aria-label={item.name || about}>
		<svg width="32" height="32" aria-hidden="true">
			<MarkShapes marks={legendSample(item, [16, 16], 1.4, ICONS, localeState.value)} />
		</svg>
		<button
			type="button"
			class="what"
			onclick={() => {
				stage.tab = 'points';
				stage.panel = true;
			}}
		>
			<strong>{item.name || m.geoNameIt()}</strong><small>{about}</small>
			<span class="sr-only">{m.geoEdit()}</span>
			<IconEdit aria-hidden="true" />
		</button>
		<button
			type="button"
			aria-label={m.geoDelete()}
			title={m.geoDelete()}
			onclick={() => discard(item.id)}
		>
			<IconTrash aria-hidden="true" />
		</button>
		<button
			type="button"
			aria-label={m.uiClose()}
			title={m.uiClose()}
			onclick={() => (stage.selected = '')}
		>
			<IconX aria-hidden="true" />
		</button>
	</div>
{/if}

<style>
	.quick {
		display: flex;
		max-width: 100%;
		align-items: center;
		padding: 0.25rem 0.25rem 0.25rem 0.6rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		box-shadow: 0 10px 28px rgb(3 12 26 / 0.35);
		pointer-events: auto;
		animation: rise 180ms ease-out;
	}
	svg {
		flex: none;
	}
	.quick > svg {
		border-radius: 0.6rem;
		background: #1b2f4d;
	}
	button {
		display: grid;
		min-width: 2.75rem;
		min-height: 2.75rem;
		flex: none;
		place-items: center;
		border-radius: 0.75rem;
		transition: background-color 150ms;
	}
	button:hover {
		background: var(--accent-soft);
	}
	button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	.what {
		min-width: 0;
		flex: 1 1 auto;
		grid-template-columns: minmax(0, 1fr) auto;
		column-gap: 0.8rem;
		justify-items: start;
		padding-inline: 0.6rem;
		line-height: 1.25;
		text-align: left;
	}
	.what :global(svg) {
		grid-area: 1 / 2 / 3 / 3;
		color: var(--muted);
	}
	strong {
		max-width: 100%;
		overflow: hidden;
		font-size: 0.88rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	small {
		color: var(--muted);
		font-size: 0.74rem;
		font-variant-numeric: tabular-nums;
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.quick {
			animation: none;
		}
	}
</style>
