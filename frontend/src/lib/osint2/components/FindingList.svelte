<script lang="ts">
	/** Proposals from a transform or a pasted text. Nothing is added until the
	 *  analyst says so: a lead is not a fact. */
	import IconPlus from '~icons/lucide/plus';
	import IconExternal from '~icons/lucide/external-link';
	import { ENTITY_COLORS, type Finding } from '../types.js';
	import { entityTypeLabel, noteText } from '../wording.js';
	import { m } from '#lib/paraglide/messages.js';

	let {
		findings,
		onadd,
		onaddAll,
		empty = '',
		busy = false
	}: {
		findings: Finding[];
		onadd: (finding: Finding) => void;
		onaddAll?: () => void;
		empty?: string;
		busy?: boolean;
	} = $props();

	const percent = (value: number) => `${Math.round(value * 100)} %`;
</script>

<div class="findings grid grid-cols-[minmax(0,1fr)] gap-[0.45rem]">
	{#if findings.length > 1 && onaddAll !== undefined}
		<div class="all flex items-center justify-between gap-2 text-xs font-bold text-muted">
			<span>{m.osintFindingsCount({ count: findings.length })}</span>
			<button
				type="button"
				class="quiet min-h-[1.9rem] rounded-full border border-line px-[0.7rem] text-xs font-extrabold text-accent enabled:hover:border-accent enabled:hover:bg-accent-soft"
				onclick={onaddAll}
				disabled={busy}>{m.osintAddAll()}</button
			>
		</div>
	{/if}
	{#if findings.length === 0}
		{#if empty}<p class="empty m-0 text-xs text-muted">{empty}</p>{/if}
	{:else}
		<ul class="grid gap-[0.3rem]">
			{#each findings as finding (finding.key)}
				<li
					class="flex items-start gap-2 rounded-[0.7rem] border border-line bg-card px-2 py-[0.45rem]"
				>
					<span
						class="dot mt-[0.3rem] size-[0.55rem] shrink-0 rounded-full bg-[var(--tone)]"
						style:--tone={ENTITY_COLORS[finding.type]}
					></span>
					<div class="body grid min-w-0 flex-1 gap-[0.1rem]">
						<span
							class={[
								'finding-label text-[0.8rem] font-bold text-strong [overflow-wrap:anywhere]',
								['url', 'hash', 'iban'].includes(finding.type) &&
									'mono text-xs [font-family:var(--font-mono,ui-monospace,monospace)]'
							]}>{finding.label}</span
						>
						<span class="meta text-xs font-bold text-muted">
							{entityTypeLabel(finding.type)} · {percent(finding.confidence)}
							{#if finding.fields.platform}· {finding.fields.platform}{/if}
						</span>
						<span class="note text-xs leading-[1.35] text-muted">{noteText(finding)}</span>
					</div>
					{#if finding.url}
						<a
							class="icon grid size-[1.7rem] shrink-0 place-items-center rounded-lg text-muted hover:bg-accent-soft hover:text-accent"
							href={finding.url}
							target="_blank"
							rel="noopener noreferrer"
							title={finding.url}
							aria-label={finding.url}
						>
							<IconExternal />
						</a>
					{/if}
					<button
						type="button"
						class="add grid size-[1.7rem] shrink-0 place-items-center rounded-lg border border-line text-muted enabled:hover:border-accent enabled:hover:bg-accent-soft enabled:hover:text-accent disabled:opacity-50"
						onclick={() => onadd(finding)}
						disabled={busy}
						aria-label={m.osintAddFinding({ label: finding.label })}
					>
						<IconPlus />
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</div>
