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
	const button =
		'inline-flex min-w-10 min-h-10 items-center justify-center gap-[0.35rem] rounded-[0.7rem] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-white';
</script>

{#if text}
	<div
		class="hint flex w-max max-w-full items-center gap-[0.35rem] rounded-[0.95rem] bg-[#0a1a30] py-[0.3rem] pr-[0.35rem] pl-[0.95rem] text-[0.86rem] text-white shadow-[0_10px_28px_rgb(3_12_26/0.4)] pointer-events-auto motion-safe:animate-[geo-appear_180ms_ease-out]"
	>
		<p class="mr-[0.35rem] leading-[1.25] text-balance" role="status">{text}</p>
		{#if !stage.asking && !stage.draft.length}
			<label
				class="inline-flex min-h-10 cursor-pointer items-center gap-[0.45rem] px-[0.35rem] text-[0.8rem] text-[#cfe0f2]"
			>
				<input
					type="checkbox"
					class="checkbox checkbox-sm border-[#8fa9c6]"
					bind:checked={stage.several}
				/>
				{m.geoSeveral()}
			</label>
		{/if}
		{#if stage.draft.length}
			<button
				type="button"
				class={[button, 'hover:bg-[rgb(255_255_255/0.14)]']}
				aria-label={m.geoCornerBack()}
				title={m.geoCornerBack()}
				onclick={() => (stage.draft = stage.draft.slice(0, -1))}
			>
				<IconBack aria-hidden="true" />
			</button>
		{/if}
		{#if enough}
			<button
				type="button"
				class={[
					button,
					'done px-[0.8rem] bg-[#27c46b] font-bold text-[#06142a] hover:bg-[#41d982]'
				]}
				onclick={() => stage.finish()}
			>
				<IconCheck aria-hidden="true" />{m.geoDone()}
			</button>
		{/if}
		<button
			type="button"
			class={[button, 'hover:bg-[rgb(255_255_255/0.14)]']}
			aria-label={m.geoCancel()}
			title={m.geoCancel()}
			onclick={() => stage.take('select')}
		>
			<IconX aria-hidden="true" />
		</button>
	</div>
{:else if stage.lost && !hushed && !stage.hints.length && !stage.info}
	<div
		class="hint flex w-max max-w-full items-center gap-[0.35rem] rounded-[0.95rem] bg-[#0a1a30] py-[0.3rem] pr-[0.35rem] pl-[0.95rem] text-[0.86rem] text-white shadow-[0_10px_28px_rgb(3_12_26/0.4)] pointer-events-auto motion-safe:animate-[geo-appear_180ms_ease-out]"
	>
		<p class="mr-[0.35rem] leading-[1.25] text-balance">{m.geoLost()}</p>
		<button
			type="button"
			class={[
				button,
				'back bg-[rgb(255_255_255/0.12)] px-[0.8rem] font-bold hover:bg-[rgb(255_255_255/0.22)]'
			]}
			onclick={() => stage.show()}
		>
			<IconFit aria-hidden="true" />{m.geoShowAll()}
		</button>
		<button
			type="button"
			class={[button, 'hover:bg-[rgb(255_255_255/0.14)]']}
			aria-label={m.uiClose()}
			title={m.uiClose()}
			onclick={() => (hushed = true)}
		>
			<IconX aria-hidden="true" />
		</button>
	</div>
{/if}

<style>
	@keyframes -global-geo-appear {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
</style>
