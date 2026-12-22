<script lang="ts">
	/** The last look at a new advert: what each step holds, what is missing and who shows it. */
	import IconCheck from '~icons/lucide/check';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import { m } from '#lib/paraglide/messages.js';
	import {
		addDays,
		DRAFT_STEPS,
		isStarted,
		LANGS,
		READABLE,
		readability,
		runtime,
		shortLink,
		stepErrors,
		type Draft,
		type DraftStep
	} from './adForm.js';
	import { obstacle } from './adList.js';
	import { formatDate } from '#lib/date.js';
	import { t } from './i18n.js';
	import {
		categoryNames,
		fieldName,
		LANG_NAMES,
		OBSTACLES,
		PLACEMENT_NAMES,
		PRESET_NAMES,
		SHAPES,
		STEP_NAMES
	} from './names.js';
	import { presetOf } from './adForm.js';
	import type { Publisher } from './types.js';

	let {
		draft,
		places,
		onfix
	}: {
		draft: Draft;
		/** The viewer's placements, once they are known. */
		places?: readonly Publisher[];
		/** Opens a step, on the field that needs attention if there is one. */
		onfix: (step: DraftStep, field?: string) => void;
	} = $props();

	const run = $derived(runtime(draft));
	const preset = $derived(presetOf(draft));
	const hard = $derived.by(() => {
		const { text, button } = readability(draft);
		return Math.min(text, button) < READABLE;
	});
	const facts = $derived<Record<DraftStep, string[]>>({
		link: [shortLink(draft.url), draft.video && m.litfassVideoField(), draft.taskChat],
		texts: [
			draft.en.title && `“${draft.en.title}”`,
			LANGS.filter((lang) => isStarted(draft[lang]))
				.map((lang) => LANG_NAMES[lang]())
				.join(', ')
		],
		look: [
			SHAPES.find((shape) => shape.id === draft.variant)!.label(),
			preset ? PRESET_NAMES[preset]() : m.litfassOwnColours()
		],
		plan: [
			draft.placements
				.map((key) => PLACEMENT_NAMES[key as keyof typeof PLACEMENT_NAMES].label())
				.join(', ') || m.litfassPlacementsAny(),
			categoryNames(draft.categories),
			draft.end
				? run
					? `${formatDate(run.first)} – ${formatDate(run.last)}`
					: m.litfassNoticeEnds({ date: formatDate(addDays(draft.end, -1)) })
				: draft.start
					? m.litfassNoticeStarts({ date: formatDate(draft.start) })
					: m.litfassNoEnd(),
			draft.weight > 1 ? `×${draft.weight}` : '',
			draft.paid ? m.litfassPaidCampaign() : ''
		]
	});

	const rows = $derived(
		(places ?? []).map((place) => ({
			place,
			why: obstacle({ ...draft, boosted_until: 0 }, place)
		}))
	);
	const taken = $derived(rows.filter((row) => !row.why).length);
</script>

<ol class="review">
	{#each DRAFT_STEPS as step (step)}
		{const problems = $derived(Object.entries(stepErrors(draft, step)))}
		<li class={[problems.length > 0 && 'is-open']}>
			{#if problems.length}
				<IconCircleAlert class="size-5" aria-label={m.litfassTextOpen()} />
			{:else}
				<IconCheck class="size-5" aria-label={m.litfassTextDone()} />
			{/if}
			<div>
				<h3>{STEP_NAMES[step]()}</h3>
				{#if problems.length}
					<ul>
						{#each problems as [field, key] (field)}
							<li>
								<button type="button" class="fix" onclick={() => onfix(step, field)}>
									<b>{fieldName(field)}:</b>
									{t(key)}
								</button>
							</li>
						{/each}
					</ul>
				{:else}
					<p>{facts[step].filter(Boolean).join(' · ')}</p>
					{#if step === 'look' && hard}<p class="doubt">{m.litfassNoticeUnreadable()}</p>{/if}
				{/if}
			</div>
			<button
				type="button"
				class="change"
				onclick={() => onfix(step)}
				aria-label="{m.litfassChange()}: {STEP_NAMES[step]()}">{m.litfassChange()}</button
			>
		</li>
	{/each}
</ol>

{#if rows.length}
	<div class="taken">
		<h3>{m.litfassTakenBy({ count: String(taken), total: String(rows.length) })}</h3>
		<ul>
			{#each rows as { place, why } (place.id)}
				<li class={[why && 'is-out']}>
					{place.name}
					{#if why}<span>{OBSTACLES[why]()}</span>{/if}
				</li>
			{/each}
		</ul>
	</div>
{/if}

<style>
	.review {
		display: grid;
	}
	.review > li {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: start;
		gap: 0.75rem;
		padding: 0.85rem 0;
	}
	.review > li + li {
		border-top: 1px solid var(--line);
	}
	.review > li > :global(svg) {
		margin-top: 0.1rem;
		color: var(--good);
	}
	.review > .is-open > :global(svg) {
		color: var(--bad);
	}
	h3 {
		font-size: 0.925rem;
		font-weight: 800;
		color: var(--strong);
	}
	p,
	.fix {
		margin-top: 0.15rem;
		font-size: 0.875rem;
		color: var(--muted);
		overflow-wrap: anywhere;
	}
	.doubt {
		color: var(--doubt);
	}
	.fix {
		min-height: 2.25rem;
		text-align: start;
		color: var(--bad);
	}
	.fix:hover {
		text-decoration: underline;
	}
	.change {
		position: relative;
		border-radius: 999px;
		padding: 0.15rem 0.6rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--accent);
	}
	.change::after {
		content: '';
		position: absolute;
		inset: -0.6rem 0;
	}
	.change:hover {
		background: var(--accent-soft);
	}
	.taken {
		border-top: 1px solid var(--line);
		padding-top: 1rem;
	}
	.taken ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin-top: 0.6rem;
	}
	.taken li {
		border: 1px solid color-mix(in srgb, var(--good) 45%, transparent);
		border-radius: 999px;
		padding: 0.25rem 0.75rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--strong);
		overflow-wrap: anywhere;
	}
	.taken .is-out {
		border-color: var(--line);
		border-style: dashed;
		color: var(--muted);
	}
	.taken span {
		font-weight: 500;
	}
	.taken span::before {
		content: '· ';
	}
</style>
