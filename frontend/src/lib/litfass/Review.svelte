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

<ol class="review grid">
	{#each DRAFT_STEPS as step (step)}
		{const problems = $derived(Object.entries(stepErrors(draft, step)))}
		<li
			class={[
				problems.length > 0 && 'is-open',
				'grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 border-t border-line py-[0.85rem] first:border-t-0'
			]}
		>
			{#if problems.length}
				<IconCircleAlert
					class="mt-[0.1rem] size-5 [color:var(--bad)]"
					aria-label={m.litfassTextOpen()}
				/>
			{:else}
				<IconCheck
					class="mt-[0.1rem] size-5 [color:var(--good)]"
					aria-label={m.litfassTextDone()}
				/>
			{/if}
			<div>
				<h3 class="text-[0.925rem] font-extrabold text-strong">{STEP_NAMES[step]()}</h3>
				{#if problems.length}
					<ul>
						{#each problems as [field, key] (field)}
							<li>
								<button
									type="button"
									class="fix mt-[0.15rem] min-h-9 text-start text-[0.875rem] [color:var(--bad)] [overflow-wrap:anywhere] hover:underline"
									onclick={() => onfix(step, field)}
								>
									<b>{fieldName(field)}:</b>
									{t(key)}
								</button>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="mt-[0.15rem] text-[0.875rem] text-muted [overflow-wrap:anywhere]">
						{facts[step].filter(Boolean).join(' · ')}
					</p>
					{#if step === 'look' && hard}
						<p
							class="doubt mt-[0.15rem] text-[0.875rem] [color:var(--doubt)] [overflow-wrap:anywhere]"
						>
							{m.litfassNoticeUnreadable()}
						</p>
					{/if}
				{/if}
			</div>
			<button
				type="button"
				class="change relative rounded-full px-[0.6rem] py-[0.15rem] text-[0.85rem] font-bold text-accent hover:bg-accent-soft after:absolute after:inset-x-0 after:-inset-y-[0.6rem] after:content-['']"
				onclick={() => onfix(step)}
				aria-label="{m.litfassChange()}: {STEP_NAMES[step]()}">{m.litfassChange()}</button
			>
		</li>
	{/each}
</ol>

{#if rows.length}
	<div class="taken border-t border-line pt-4">
		<h3 class="text-[0.925rem] font-extrabold text-strong">
			{m.litfassTakenBy({ count: String(taken), total: String(rows.length) })}
		</h3>
		<ul class="mt-[0.6rem] flex flex-wrap gap-[0.4rem]">
			{#each rows as { place, why } (place.id)}
				<li
					class={[
						'rounded-full border px-3 py-1 text-[0.8rem] font-bold [overflow-wrap:anywhere]',
						why
							? 'is-out border-dashed border-line text-muted'
							: 'text-strong [border-color:color-mix(in_srgb,var(--good)_45%,transparent)]'
					]}
				>
					{place.name}
					{#if why}<span class="font-medium before:content-['·_']">{OBSTACLES[why]()}</span>{/if}
				</li>
			{/each}
		</ul>
	</div>
{/if}
