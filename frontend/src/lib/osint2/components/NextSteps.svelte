<script lang="ts">
	/** What the case still needs: five steps, each one press away from where it is done. */
	import { m } from '#lib/paraglide/messages.js';
	import IconCheck from '~icons/lucide/check';
	import { currentStep, nextSteps, type NextStep, type StepId } from '../next.js';
	import { osint } from '../state.svelte.js';

	let { onpick }: { onpick: (step: NextStep) => void } = $props();

	const steps = $derived(
		nextSteps(
			osint.active?.entities ?? [],
			osint.active?.edges ?? [],
			osint.evidence,
			osint.chainCheck
		)
	);
	const now = $derived(currentStep(steps));
	const named = $derived(
		osint.active?.entities.find(
			(entity) => entity.id === steps.find((step) => step.id === now)?.entityId
		)?.label ?? ''
	);

	const NAMES: Record<StepId, () => string> = {
		add: m.osintNextAdd,
		link: m.osintNextLink,
		grade: m.osintNextGrade,
		prove: m.osintNextProve,
		verify: m.osintNextVerify
	};
	const hint = $derived(
		now === 'add'
			? m.osintNextAddHint()
			: now === 'link'
				? m.osintNextLinkHint({ label: named })
				: now === 'grade'
					? m.osintNextGradeHint({ label: named })
					: now === 'prove'
						? m.osintNextProveHint()
						: now === 'verify'
							? m.osintNextVerifyHint()
							: m.osintNextDone()
	);
</script>

<section
	class="next grid grid-cols-[minmax(0,1fr)] gap-2 rounded-2xl border border-line bg-card p-[0.6rem]"
	aria-label={m.osintNextTitle()}
>
	<ol class="m-0 flex list-none flex-wrap gap-[0.35rem] p-0">
		{#each steps as step, index (step.id)}
			<li class="flex-auto">
				<button
					type="button"
					class={[
						'flex min-h-11 w-full items-center gap-2 rounded-[0.7rem] border px-[0.7rem] py-[0.3rem] text-left text-[0.85rem] font-bold transition-[background-color,border-color] duration-150 hover:bg-page-2',
						step.done && 'done',
						step.id === now && 'now',
						step.id === now
							? 'border-accent bg-accent-soft text-strong'
							: 'border-transparent text-muted'
					]}
					aria-current={step.id === now ? 'step' : undefined}
					onclick={() => onpick(step)}
				>
					<span
						class={[
							'mark grid size-6 shrink-0 place-items-center rounded-full border-2 text-xs tabular-nums',
							step.done
								? 'border-[var(--osint-good)] bg-[var(--osint-good)] text-[var(--bg)]'
								: step.id === now
									? 'border-accent'
									: 'border-line'
						]}
					>
						{#if step.done}<IconCheck aria-hidden="true" />{:else}{index + 1}{/if}
					</span>
					<span class="what">
						{NAMES[step.id]()}
						{#if step.done}<span class="sr-only">{m.osintNextStepDone()}</span>{/if}
					</span>
					{#if step.left}<span class="left ml-auto text-xs whitespace-nowrap tabular-nums"
							>{m.osintNextLeft({ count: step.left })}</span
						>{/if}
				</button>
			</li>
		{/each}
	</ol>
	<p class="m-0 px-[0.4rem] text-[0.85rem] leading-[1.45] text-ink" aria-live="polite">{hint}</p>
</section>
