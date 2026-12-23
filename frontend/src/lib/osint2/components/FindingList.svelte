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

<div class="findings">
	{#if findings.length > 1 && onaddAll !== undefined}
		<div class="all">
			<span>{m.osintFindingsCount({ count: findings.length })}</span>
			<button type="button" class="quiet" onclick={onaddAll} disabled={busy}
				>{m.osintAddAll()}</button
			>
		</div>
	{/if}
	{#if findings.length === 0}
		{#if empty}<p class="empty">{empty}</p>{/if}
	{:else}
		<ul>
			{#each findings as finding (finding.key)}
				<li>
					<span class="dot" style:--tone={ENTITY_COLORS[finding.type]}></span>
					<div class="body">
						<span class={['label', ['url', 'hash', 'iban'].includes(finding.type) && 'mono']}
							>{finding.label}</span
						>
						<span class="meta">
							{entityTypeLabel(finding.type)} · {percent(finding.confidence)}
							{#if finding.fields.platform}· {finding.fields.platform}{/if}
						</span>
						<span class="note">{noteText(finding)}</span>
					</div>
					{#if finding.url}
						<a
							class="icon"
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
						class="add"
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

<style>
	.findings {
		grid-template-columns: minmax(0, 1fr);
		display: grid;
		gap: 0.45rem;
	}
	.all {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 700;
	}
	ul {
		display: grid;
		gap: 0.3rem;
		max-height: 22rem;
		overflow: auto;
		padding-right: 0.2rem;
	}
	li {
		display: flex;
		align-items: start;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 0.7rem;
		background: var(--card);
		padding: 0.45rem 0.5rem;
	}
	.dot {
		width: 0.55rem;
		height: 0.55rem;
		flex-shrink: 0;
		margin-top: 0.3rem;
		border-radius: 999px;
		background: var(--tone);
	}
	.body {
		display: grid;
		gap: 0.1rem;
		min-width: 0;
		flex: 1;
	}
	.label {
		overflow-wrap: anywhere;
		color: var(--strong);
		font-size: 0.8rem;
		font-weight: 700;
	}
	.label.mono {
		font-family: var(--font-mono, ui-monospace, monospace);
		font-size: 0.75rem;
	}
	.meta {
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 700;
	}
	.note {
		color: var(--muted);
		font-size: 0.75rem;
		line-height: 1.35;
	}
	.icon,
	.add {
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		flex-shrink: 0;
		border-radius: 0.5rem;
		color: var(--muted);
	}
	.icon:hover {
		color: var(--accent);
		background: var(--accent-soft);
	}
	.add {
		border: 1px solid var(--line);
	}
	.add:hover:not(:disabled) {
		border-color: var(--accent);
		color: var(--accent);
		background: var(--accent-soft);
	}
	.add:disabled {
		opacity: 0.5;
	}
	.quiet {
		min-height: 1.9rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 0.7rem;
		font-size: 0.75rem;
		font-weight: 800;
		color: var(--accent);
	}
	.quiet:hover:not(:disabled) {
		background: var(--accent-soft);
		border-color: var(--accent);
	}
	.empty {
		margin: 0;
		color: var(--muted);
		font-size: 0.75rem;
	}
</style>
