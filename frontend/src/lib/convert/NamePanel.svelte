<script lang="ts">
	/** A name letter by letter, to unmask a copy of a channel. */
	import IconOk from '~icons/lucide/circle-check';
	import IconWarn from '~icons/lucide/triangle-alert';
	import {
		allTwins,
		checkName,
		letters,
		likeness,
		type Likeness,
		type Script
	} from '../homoglyphs.js';
	import { m } from '../paraglide/messages.js';
	import CompareField from './CompareField.svelte';

	let { text, other = $bindable() }: { text: string; other: string } = $props();

	const name = $derived(text.trim());
	const report = $derived(checkName(name));
	/** Long texts are cut: this is about names. */
	const tiles = $derived(letters(name).slice(0, 80));
	const suspicious = $derived(report.mixed || report.invisible.length > 0);
	const scripts: Record<Script, () => string> = {
		latin: m.convScriptLatin,
		cyrillic: m.convScriptCyrillic,
		greek: m.convScriptGreek,
		other: m.convScriptOther
	};
	const verdicts: Record<Likeness, () => string> = {
		same: m.convNameSame,
		twin: m.convNameTwin,
		close: m.convNameClose,
		different: m.convNameDifferent
	};
	const alike = $derived(likeness(name, other.trim()));
</script>

{#snippet verdict(warn: boolean, lines: string[])}
	<div
		class={[
			'flex gap-[0.6rem] rounded-2xl border px-4 py-[0.8rem] font-semibold text-strong',
			warn
				? 'border-error bg-[color-mix(in_srgb,var(--color-error)_10%,transparent)]'
				: 'border-line bg-accent-soft'
		]}
	>
		{#if warn}
			<IconWarn class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
		{:else}
			<IconOk class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
		{/if}
		<div>
			{#each lines as line (line)}<p>{line}</p>{/each}
		</div>
	</div>
{/snippet}

{#if name}
	{@render verdict(
		suspicious || allTwins(name),
		[
			report.mixed && m.convSpoofMixed(),
			report.invisible.length > 0 && m.convSpoofInvisible({ chars: report.invisible.join(', ') }),
			!suspicious && (allTwins(name) ? m.convNameTwins() : m.convSpoofClean())
		].filter((line) => typeof line === 'string')
	)}
	<div>
		<h3 class="text-[0.95rem] font-bold text-strong">{m.convNameLetters()}</h3>
		<ul class="mt-[0.6rem] flex flex-wrap items-start gap-[0.35rem]">
			{#each tiles as letter, index (index)}
				<li
					class={[
						'grid min-w-[2.4rem] justify-items-center rounded-[0.7rem] border px-[0.5rem] py-[0.4rem] motion-safe:animate-[conv-in_220ms_ease-out_backwards]',
						letter.kind !== 'plain'
							? 'border-error bg-[color-mix(in_srgb,var(--color-error)_12%,transparent)]'
							: 'border-line bg-page-2'
					]}
					style:animation-delay="{index * 14}ms"
				>
					<span class="text-[1.35rem] leading-[1.3] font-bold text-strong"
						>{letter.kind === 'invisible' ? '·' : letter.char.trim() || '␣'}</span
					>
					{#if letter.kind !== 'plain'}
						<small
							class="max-w-[5.5rem] text-center text-xs leading-[1.3] font-semibold text-strong"
						>
							{letter.kind === 'foreign' && letter.script ? scripts[letter.script]() : ''}
							{letter.code}
						</small>
					{/if}
				</li>
			{/each}
		</ul>
	</div>
	<dl class="flex flex-wrap gap-x-10 gap-y-3">
		<div>
			<dt class="text-[0.8rem] font-bold text-muted">{m.convSpoofSkeleton()}</dt>
			<dd class="text-[1.1rem] font-bold text-strong [overflow-wrap:anywhere]">
				{report.skeleton}
			</dd>
		</div>
		<div>
			<dt class="text-[0.8rem] font-bold text-muted">{m.convSpoofScripts()}</dt>
			<dd class="text-[1.1rem] font-bold text-strong [overflow-wrap:anywhere]">
				{report.scripts.map((script) => scripts[script]()).join(', ') || '–'}
			</dd>
		</div>
	</dl>
	<CompareField bind:value={other} label={m.convCompareName()} readable={other.trim() !== ''}>
		{@render verdict(alike === 'twin' || alike === 'close', [verdicts[alike]()])}
	</CompareField>
{/if}

<style>
	@keyframes -global-conv-in {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
</style>
