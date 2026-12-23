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

<section class="next" aria-label={m.osintNextTitle()}>
	<ol>
		{#each steps as step, index (step.id)}
			<li>
				<button
					type="button"
					class={{ done: step.done, now: step.id === now }}
					aria-current={step.id === now ? 'step' : undefined}
					onclick={() => onpick(step)}
				>
					<span class="mark">
						{#if step.done}<IconCheck aria-hidden="true" />{:else}{index + 1}{/if}
					</span>
					<span class="what">
						{NAMES[step.id]()}
						{#if step.done}<span class="sr-only">{m.osintNextStepDone()}</span>{/if}
					</span>
					{#if step.left}<span class="left">{m.osintNextLeft({ count: step.left })}</span>{/if}
				</button>
			</li>
		{/each}
	</ol>
	<p aria-live="polite">{hint}</p>
</section>

<style>
	.next {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.6rem;
	}
	ol {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		flex: 1 1 auto;
	}
	button {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: 100%;
		min-height: 2.75rem;
		border: 1px solid transparent;
		border-radius: 0.7rem;
		padding: 0.3rem 0.7rem;
		color: var(--muted);
		font-size: 0.85rem;
		font-weight: 700;
		text-align: left;
		transition:
			background-color 150ms,
			border-color 150ms;
	}
	button:hover {
		background: var(--bg-2);
	}
	.now {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--strong);
	}
	.mark {
		display: grid;
		flex-shrink: 0;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border: 2px solid var(--line);
		border-radius: 999px;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
	}
	.now .mark {
		border-color: var(--accent);
	}
	.done .mark {
		border-color: var(--osint-good);
		background: var(--osint-good);
		color: var(--bg);
	}
	.left {
		margin-left: auto;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	p {
		margin: 0;
		padding-inline: 0.4rem;
		color: var(--ink);
		font-size: 0.85rem;
		line-height: 1.45;
	}
</style>
