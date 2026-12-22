<script lang="ts">
	/** Says what the next tap does while a tool is in hand, with the buttons to end it. */
	import { m } from '#lib/paraglide/messages.js';
	import IconCheck from '~icons/lucide/check';
	import IconFit from '~icons/lucide/maximize';
	import IconBack from '~icons/lucide/undo-2';
	import IconX from '~icons/lucide/x';
	import { LEAST } from './board.js';
	import { stage } from './stage.svelte.js';

	const TEXT = {
		point: m.geoHintPoint,
		line: m.geoHintLine,
		arrow: m.geoHintArrow,
		area: m.geoHintArea,
		circle: m.geoHintCircle
	};
	const course = $derived(['line', 'arrow', 'area'].includes(stage.tool));
	const enough = $derived(
		stage.tool !== 'select' && course && stage.draft.length >= LEAST[stage.tool]
	);
	const text = $derived(
		stage.asking
			? stage.asking.text
			: stage.tool === 'select'
				? ''
				: enough
					? m.geoHintFinish()
					: TEXT[stage.tool]()
	);

	/** Whoever looks elsewhere on purpose is told once, until the drawing was in sight again. */
	let hushed = $state(false);
	$effect(() => {
		if (!stage.lost) hushed = false;
	});
</script>

{#if text}
	<div class="hint">
		<p role="status">{text}</p>
		{#if !stage.asking && !stage.draft.length}
			<label>
				<input type="checkbox" class="checkbox checkbox-sm" bind:checked={stage.several} />
				{m.geoSeveral()}
			</label>
		{/if}
		{#if stage.draft.length}
			<button
				type="button"
				aria-label={m.geoCornerBack()}
				title={m.geoCornerBack()}
				onclick={() => (stage.draft = stage.draft.slice(0, -1))}
			>
				<IconBack aria-hidden="true" />
			</button>
		{/if}
		{#if enough}
			<button type="button" class="done" onclick={() => stage.finish()}>
				<IconCheck aria-hidden="true" />{m.geoDone()}
			</button>
		{/if}
		<button
			type="button"
			aria-label={m.geoCancel()}
			title={m.geoCancel()}
			onclick={() => stage.take('select')}
		>
			<IconX aria-hidden="true" />
		</button>
	</div>
{:else if stage.lost && !hushed && !stage.hints.length && !stage.info}
	<div class="hint">
		<p>{m.geoLost()}</p>
		<button type="button" class="back" onclick={() => stage.show()}>
			<IconFit aria-hidden="true" />{m.geoShowAll()}
		</button>
		<button
			type="button"
			aria-label={m.uiClose()}
			title={m.uiClose()}
			onclick={() => (hushed = true)}
		>
			<IconX aria-hidden="true" />
		</button>
	</div>
{/if}

<style>
	.hint {
		display: flex;
		width: max-content;
		max-width: 100%;
		align-items: center;
		gap: 0.35rem;
		padding: 0.3rem 0.35rem 0.3rem 0.95rem;
		border-radius: 0.95rem;
		background: #0a1a30;
		color: #ffffff;
		font-size: 0.86rem;
		box-shadow: 0 10px 28px rgb(3 12 26 / 0.4);
		pointer-events: auto;
		animation: appear 180ms ease-out;
	}
	p {
		margin-right: 0.35rem;
		line-height: 1.25;
		text-wrap: balance;
	}
	label {
		display: inline-flex;
		min-height: 2.5rem;
		align-items: center;
		gap: 0.45rem;
		padding-inline: 0.35rem;
		color: #cfe0f2;
		font-size: 0.8rem;
		cursor: pointer;
	}
	label input {
		border-color: #8fa9c6;
	}
	button {
		display: inline-flex;
		min-width: 2.5rem;
		min-height: 2.5rem;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		border-radius: 0.7rem;
		transition: background-color 150ms;
	}
	button:hover {
		background: rgb(255 255 255 / 0.14);
	}
	button:focus-visible {
		outline: 2px solid #ffffff;
	}
	.done {
		padding-inline: 0.8rem;
		background: #27c46b;
		color: #06142a;
		font-weight: 700;
	}
	.done:hover {
		background: #41d982;
	}
	.back {
		padding-inline: 0.8rem;
		background: rgb(255 255 255 / 0.12);
		font-weight: 700;
	}
	.back:hover {
		background: rgb(255 255 255 / 0.22);
	}
	@keyframes appear {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.hint {
			animation: none;
		}
	}
</style>
