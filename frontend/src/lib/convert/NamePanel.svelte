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
	<div class={['verdict', warn && 'is-warning']}>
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
		<h3>{m.convNameLetters()}</h3>
		<ul class="tiles">
			{#each tiles as letter, index (index)}
				<li class={[letter.kind !== 'plain' && 'is-odd']} style:animation-delay="{index * 14}ms">
					<span class="char">{letter.kind === 'invisible' ? '·' : letter.char.trim() || '␣'}</span>
					{#if letter.kind !== 'plain'}
						<small>
							{letter.kind === 'foreign' && letter.script ? scripts[letter.script]() : ''}
							{letter.code}
						</small>
					{/if}
				</li>
			{/each}
		</ul>
	</div>
	<dl>
		<div>
			<dt>{m.convSpoofSkeleton()}</dt>
			<dd>{report.skeleton}</dd>
		</div>
		<div>
			<dt>{m.convSpoofScripts()}</dt>
			<dd>{report.scripts.map((script) => scripts[script]()).join(', ') || '–'}</dd>
		</div>
	</dl>
	<CompareField bind:value={other} label={m.convCompareName()} readable={other.trim() !== ''}>
		{@render verdict(alike === 'twin' || alike === 'close', [verdicts[alike]()])}
	</CompareField>
{/if}

<style>
	.verdict {
		display: flex;
		gap: 0.6rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--accent-soft);
		padding: 0.8rem 1rem;
		font-weight: 600;
		color: var(--strong);
	}
	.is-warning {
		border-color: var(--color-error);
		background: color-mix(in srgb, var(--color-error) 10%, transparent);
	}
	h3 {
		font-size: 0.95rem;
		font-weight: 700;
		color: var(--strong);
	}
	.tiles {
		display: flex;
		flex-wrap: wrap;
		align-items: start;
		gap: 0.35rem;
		margin-top: 0.6rem;
	}
	li {
		display: grid;
		min-width: 2.4rem;
		justify-items: center;
		border: 1px solid var(--line);
		border-radius: 0.7rem;
		background: var(--bg-2);
		padding: 0.4rem 0.5rem;
	}
	.is-odd {
		border-color: var(--color-error);
		background: color-mix(in srgb, var(--color-error) 12%, transparent);
	}
	.char {
		font-size: 1.35rem;
		font-weight: 700;
		line-height: 1.3;
		color: var(--strong);
	}
	small {
		max-width: 5.5rem;
		font-size: 0.75rem;
		font-weight: 600;
		line-height: 1.3;
		text-align: center;
		color: var(--strong);
	}
	dl {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 2.5rem;
	}
	dt {
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	dd {
		font-size: 1.1rem;
		font-weight: 700;
		color: var(--strong);
		overflow-wrap: anywhere;
	}
	@media (prefers-reduced-motion: no-preference) {
		li {
			animation: in 220ms ease-out backwards;
		}
	}
	@keyframes in {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
</style>
