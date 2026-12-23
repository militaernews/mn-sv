<script lang="ts">
	/** How one figure compares with all channels and with the channel's language. */
	import IconGlobe from '~icons/lucide/globe';
	import IconLanguages from '~icons/lucide/languages';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import type { Rank, RankPair } from '#lib/newsmix/compare.js';
	import { languageLabel } from '#lib/newsmix/languages.js';

	interface Props {
		rank: RankPair | null | undefined;
		/** The channel's language, named in the language badge's tooltip. */
		language?: string | null;
		variant?: 'inline' | 'pill';
	}

	let { rank, language, variant = 'inline' }: Props = $props();

	const tone = (r: Rank) =>
		r.verdict === 'better'
			? 'text-success'
			: r.verdict === 'worse'
				? 'text-warning'
				: 'text-base-content/50';
	const shape = $derived(
		variant === 'pill'
			? 'inline-flex items-center gap-0.5 rounded-full bg-base-300/60 px-1.5 py-0.5'
			: 'ml-1 inline-flex items-center gap-0.5 align-middle'
	);
	const top = (r: Rank) => String(Math.max(1, 100 - r.topShare));
</script>

{#if rank?.global}
	<span
		class="{shape} text-[0.65rem] font-bold tabular-nums {variant === 'inline'
			? tone(rank.global)
			: ''}"
		title={m.nmRankCompare()}
	>
		<IconGlobe class="size-2.5" aria-hidden="true" />
		{m.nmRankTop({ percent: top(rank.global) })}
	</span>
{/if}
{#if rank?.language}
	<span
		class="{shape} text-[0.65rem] font-bold tabular-nums {variant === 'inline'
			? tone(rank.language)
			: ''}"
		title={language
			? m.nmRankLanguage({ language: languageLabel(language, localeState.value, true) })
			: m.nmRankCompare()}
	>
		<IconLanguages class="size-2.5" aria-hidden="true" />
		{m.nmRankTop({ percent: top(rank.language) })}
	</span>
{/if}
