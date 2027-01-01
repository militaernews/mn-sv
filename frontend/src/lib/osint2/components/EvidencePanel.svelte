<script lang="ts">
	/** The case's local chain of custody: what was sealed, when, and whether
	 *  the chain still verifies. Records are read-only; only a whole case can
	 *  be deleted, which is what keeps the chain meaningful. */
	import { m } from '#lib/paraglide/messages.js';
	import { toasts } from '#lib/toast.svelte.js';
	import IconShieldCheck from '~icons/lucide/shield-check';
	import IconDownload from '~icons/lucide/download';
	import IconCopy from '~icons/lucide/copy';
	import { shortHash } from '../hash.js';
	import { osint } from '../state.svelte.js';
	import { downloadText, safeFileName } from '../files.js';
	import { admiraltyCode } from '../admiralty.js';
	import { originLabel } from '../wording.js';

	let busy = $state(false);

	const records = $derived([...osint.evidence].sort((a, b) => b.seq - a.seq));

	async function verify() {
		busy = true;
		try {
			const result = await osint.verifyEvidence();
			if (result.ok) toasts.show(m.osintEvidenceIntact({ count: result.count }));
			else
				toasts.show(m.osintEvidenceBroken({ seq: result.seq, reason: result.reason }), {
					tone: 'error'
				});
		} finally {
			busy = false;
		}
	}

	async function exportAll() {
		const text = await osint.exportActive(true);
		const name = osint.active?.name ?? 'case';
		downloadText(safeFileName(`${name} evidence`, 'json'), text);
	}

	async function copyHash(hash: string) {
		try {
			await navigator.clipboard.writeText(hash);
			toasts.show(m.osintHashCopied());
		} catch {
			toasts.show(m.osintCopyFailed(), { tone: 'error' });
		}
	}

	const check = $derived(osint.chainCheck);
</script>

<section class="evidence" aria-labelledby="osint-evidence-title">
	<header>
		<h2 id="osint-evidence-title">
			{m.osintEvidence()} <span class="count">{osint.evidence.length}</span>
		</h2>
		<div class="actions">
			<button
				type="button"
				class="quiet"
				onclick={verify}
				disabled={busy || osint.evidence.length === 0}
			>
				<IconShieldCheck />
				{m.osintEvidenceVerify()}
			</button>
			<button
				type="button"
				class="quiet"
				onclick={exportAll}
				disabled={osint.evidence.length === 0}
			>
				<IconDownload />
				{m.osintEvidenceExport()}
			</button>
		</div>
	</header>
	<p class="hint">{m.osintEvidenceHint()}</p>

	{#if check}
		<p class={['check', !check.ok && 'bad']}>
			{#if check.ok}
				{m.osintEvidenceIntact({ count: check.count })}
			{:else}
				{m.osintEvidenceBroken({ seq: check.seq, reason: check.reason })}
			{/if}
		</p>
	{/if}

	{#if records.length === 0}
		<p class="empty">{m.osintEvidenceEmpty()}</p>
	{:else}
		<ul class="records">
			{#each records as record (record.id)}
				<li>
					<details>
						<summary>
							<span class="seq">#{record.seq}</span>
							<span class="kind">{originLabel(record.kind)}</span>
							<span class="title">{record.title}</span>
							{#if record.admiralty}
								<span class="grade">{admiraltyCode(record.admiralty)}</span>
							{/if}
							<time class="time" datetime={record.capturedAt} title={record.capturedAt}
								>{record.capturedAt.slice(5, 16).replace('T', ' ')}</time
							>
						</summary>
						<div class="body">
							<dl>
								<dt>{m.osintEvidenceTarget()}</dt>
								<dd>{record.target}</dd>
								<dt>SHA-512</dt>
								<dd class="hash">
									{record.sha512}
									<button
										type="button"
										class="copy"
										onclick={() => copyHash(record.sha512)}
										aria-label={m.osintCopyHash()}
										title={m.osintCopyHash()}
									>
										<IconCopy />
									</button>
								</dd>
								<dt>{m.osintEvidencePrev()}</dt>
								<dd class="hash">{record.prevSha ? shortHash(record.prevSha) : '∅'}</dd>
							</dl>
							<!-- svelte-ignore a11y_no_noninteractive_tabindex -- long payload scrolls here -->
							<pre
								tabindex="0"
								role="region"
								aria-label={record.title || m.osintEvidence()}>{record.payload}</pre>
						</div>
					</details>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.evidence {
		grid-template-columns: minmax(0, 1fr);
		display: grid;
		gap: 0.6rem;
		align-content: start;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.8rem;
		min-width: 0;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.4rem;
	}
	h2 {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		margin: 0;
		color: var(--strong);
		font-size: 0.95rem;
		font-weight: 800;
	}
	.count {
		border-radius: 999px;
		background: var(--bg-2);
		padding: 0.05rem 0.5rem;
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 800;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	.quiet {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		min-height: 2rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 0.65rem;
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 700;
	}
	.quiet:hover:not(:disabled) {
		color: var(--accent);
		border-color: var(--accent);
	}
	.quiet:disabled {
		opacity: 0.5;
	}
	.hint {
		margin: 0;
		color: var(--muted);
		font-size: 0.75rem;
		line-height: 1.4;
	}
	.check {
		margin: 0;
		border: 1px solid color-mix(in srgb, var(--osint-good) 45%, var(--line));
		border-radius: 0.65rem;
		background: color-mix(in srgb, var(--osint-good) 8%, transparent);
		padding: 0.45rem 0.6rem;
		color: var(--osint-good);
		font-size: 0.75rem;
		font-weight: 700;
	}
	.check.bad {
		border-color: color-mix(in srgb, var(--osint-bad) 45%, var(--line));
		background: color-mix(in srgb, var(--osint-bad) 8%, transparent);
		color: var(--osint-bad);
	}
	ul {
		display: grid;
		gap: 0.3rem;
	}
	details {
		border: 1px solid var(--line);
		border-radius: 0.7rem;
		background: var(--bg-2);
	}
	summary {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.4rem 0.5rem;
		cursor: pointer;
		list-style: none;
		min-width: 0;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	.seq {
		flex-shrink: 0;
		border-radius: 999px;
		background: var(--accent-soft);
		padding: 0.02rem 0.35rem;
		color: var(--accent);
		font-size: 0.75rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.kind {
		flex-shrink: 0;
		border-radius: 999px;
		background: var(--card);
		border: 1px solid var(--line);
		padding: 0.02rem 0.35rem;
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 800;
		text-transform: uppercase;
	}
	.title {
		min-width: 0;
		overflow: hidden;
		flex: 1;
		color: var(--strong);
		font-size: 0.75rem;
		font-weight: 700;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.grade {
		flex-shrink: 0;
		color: var(--accent);
		font-size: 0.75rem;
		font-weight: 800;
	}
	.time {
		flex-shrink: 0;
		color: var(--muted);
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		opacity: 0.8;
	}
	.records {
		grid-template-columns: minmax(0, 1fr);
	}
	.body {
		display: grid;
		gap: 0.4rem;
		border-top: 1px solid var(--line);
		padding: 0.5rem;
	}
	dl {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.15rem 0.5rem;
		margin: 0;
		font-size: 0.75rem;
	}
	dt {
		color: var(--muted);
		font-weight: 800;
	}
	dd {
		margin: 0;
		overflow-wrap: anywhere;
		color: var(--ink);
	}
	.hash {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		font-family: var(--font-mono, ui-monospace, monospace);
		font-size: 0.75rem;
	}
	.copy {
		display: grid;
		place-items: center;
		width: 1.4rem;
		height: 1.4rem;
		flex-shrink: 0;
		border-radius: 0.35rem;
		color: var(--muted);
	}
	.copy:hover {
		color: var(--accent);
		background: var(--accent-soft);
	}
	pre {
		max-height: 14rem;
		overflow: auto;
		overscroll-behavior: contain;
		border-radius: 0.5rem;
		background: var(--bg);
		padding: 0.45rem;
		color: var(--muted);
		font-size: 0.75rem;
		line-height: 1.45;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	pre:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.empty {
		margin: 0;
		color: var(--muted);
		font-size: 0.78rem;
	}
</style>
