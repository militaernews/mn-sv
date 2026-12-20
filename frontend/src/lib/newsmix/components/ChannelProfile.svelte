<script lang="ts">
	/** A channel's classification on its page: category, official mark, usual
	 * languages and topics, and the automated factuality rating. Everything that
	 * comes from the automated analysis is labelled as such. */
	import IconSparkles from '~icons/lucide/sparkles';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { categoryLabel, languageName, type ChannelProfile } from '#lib/newsmix/analysis.js';
	import { score, scoreColor } from '#lib/newsmix/reliability.js';
	import OfficialBadge from './OfficialBadge.svelte';

	interface Props {
		profile: ChannelProfile;
	}

	let { profile }: Props = $props();

	const locale = $derived(localeState.value);
	const percent = (share: number) =>
		new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(share);
	const dateLabel = (value: string) =>
		new Date(value).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
	const factualityLabel = (value: number) =>
		[m.nmFactuality1(), m.nmFactuality2(), m.nmFactuality3(), m.nmFactuality4(), m.nmFactuality5()][
			value - 1
		];
	const visible = $derived(
		Boolean(
			profile.category ||
			profile.official ||
			profile.topics.length ||
			profile.languages.length ||
			profile.factuality
		)
	);
</script>

{#snippet automatedTag()}
	<span
		class="inline-flex items-center gap-0.5 text-[0.7rem] text-base-content/50"
		title={m.nmAutomatedHint()}
	>
		<IconSparkles class="size-3" aria-hidden="true" />{m.nmAutomated()}
	</span>
{/snippet}

{#if visible}
	<section class="tg-panel p-5" aria-labelledby="nm-profile">
		<h2 id="nm-profile" class="nm-profile-title">{m.nmProfileTitle()}</h2>
		<dl class="mt-3 grid gap-4 text-sm sm:grid-cols-2">
			{#if profile.category || profile.official}
				<div>
					<dt class="text-xs text-base-content/60">{m.nmCategory()}</dt>
					<dd class="mt-1 flex flex-wrap items-center gap-2">
						{#if profile.category}
							<span class="font-semibold">{categoryLabel(profile.category.value)}</span>
							{#if profile.category.automated}{@render automatedTag()}{/if}
						{/if}
						{#if profile.official}
							<OfficialBadge automated={profile.officialAutomated} />
						{/if}
					</dd>
				</div>
			{/if}
			{#if profile.languages.length}
				<div>
					<dt class="flex items-center gap-2 text-xs text-base-content/60">
						{m.nmPostLanguages()}
						{@render automatedTag()}
					</dt>
					<dd class="mt-1 flex flex-wrap gap-1.5">
						{#each profile.languages as language (language.code)}
							<span class="badge badge-outline badge-sm">
								{languageName(language.code, locale)}
								<span class="tabular-nums opacity-60">{percent(language.share)}</span>
							</span>
						{/each}
					</dd>
				</div>
			{/if}
			{#if profile.topics.length}
				<div class="sm:col-span-2">
					<dt class="flex items-center gap-2 text-xs text-base-content/60">
						{m.nmTopics()}
						{@render automatedTag()}
					</dt>
					<dd class="mt-1 flex flex-wrap gap-1.5">
						{#each profile.topics as topic (topic)}
							<span class="badge badge-soft badge-sm badge-primary">{topic}</span>
						{/each}
					</dd>
				</div>
			{/if}
		</dl>
		{#if profile.factuality}
			{const factuality = $derived(profile.factuality)}
			<div class="mt-4 border-t border-base-300/60 pt-4">
				<p class="flex items-center gap-2 text-xs text-base-content/60">
					{m.nmFactualityTitle()}
					{@render automatedTag()}
				</p>
				<p class="mt-1 flex items-center gap-2 text-lg font-bold">
					<span class="size-3 rounded-full" style:background={scoreColor(score(factuality.score))}
					></span>
					{factuality.score}/5 · {factualityLabel(factuality.score)}
				</p>
				{#if factuality.note}
					<p class="mt-1 text-sm text-base-content/75">{factuality.note}</p>
				{/if}
				<p class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-base-content/50">
					<a
						href="/docs/newsmix#{m.nmFactualityAnchor()}"
						class="underline decoration-dotted underline-offset-2 hover:text-base-content"
					>
						{m.nmFactualityMore()}
					</a>
					{#if factuality.at}
						<span>{m.nmFactualityRated({ date: dateLabel(factuality.at) })}</span>
					{/if}
					{#if factuality.model}<span class="font-mono">({factuality.model})</span>{/if}
				</p>
			</div>
		{/if}
	</section>
{/if}

<style>
	.nm-profile-title {
		font-size: 0.8125rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: color-mix(in oklab, var(--color-base-content) 65%, transparent);
	}
</style>
