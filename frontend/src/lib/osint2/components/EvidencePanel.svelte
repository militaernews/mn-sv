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

<section
	class="evidence grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-[0.6rem] rounded-2xl border border-line bg-card p-[0.8rem]"
	aria-labelledby="osint-evidence-title"
>
	<header class="flex flex-wrap items-center justify-between gap-[0.4rem]">
		<h2
			id="osint-evidence-title"
			class="m-0 flex items-center gap-[0.35rem] text-[0.95rem] font-extrabold text-strong"
		>
			{m.osintEvidence()}
			<span class="count rounded-full bg-page-2 px-2 py-[0.05rem] text-xs font-extrabold text-muted"
				>{osint.evidence.length}</span
			>
		</h2>
		<div class="actions flex flex-wrap gap-[0.3rem]">
			<button
				type="button"
				class="quiet inline-flex min-h-8 items-center gap-1 rounded-full border border-line px-[0.65rem] text-xs font-bold text-muted enabled:hover:border-accent enabled:hover:text-accent disabled:opacity-50"
				onclick={verify}
				disabled={busy || osint.evidence.length === 0}
			>
				<IconShieldCheck />
				{m.osintEvidenceVerify()}
			</button>
			<button
				type="button"
				class="quiet inline-flex min-h-8 items-center gap-1 rounded-full border border-line px-[0.65rem] text-xs font-bold text-muted enabled:hover:border-accent enabled:hover:text-accent disabled:opacity-50"
				onclick={exportAll}
				disabled={osint.evidence.length === 0}
			>
				<IconDownload />
				{m.osintEvidenceExport()}
			</button>
		</div>
	</header>
	<p class="hint m-0 text-xs leading-[1.4] text-muted">{m.osintEvidenceHint()}</p>

	{#if check}
		<p
			class={[
				'check m-0 rounded-[0.65rem] border px-[0.6rem] py-[0.45rem] text-xs font-bold',
				!check.ok
					? 'bad border-[color-mix(in_srgb,var(--osint-bad)_45%,var(--line))] bg-[color-mix(in_srgb,var(--osint-bad)_8%,transparent)] text-[var(--osint-bad)]'
					: 'border-[color-mix(in_srgb,var(--osint-good)_45%,var(--line))] bg-[color-mix(in_srgb,var(--osint-good)_8%,transparent)] text-[var(--osint-good)]'
			]}
		>
			{#if check.ok}
				{m.osintEvidenceIntact({ count: check.count })}
			{:else}
				{m.osintEvidenceBroken({ seq: check.seq, reason: check.reason })}
			{/if}
		</p>
	{/if}

	{#if records.length === 0}
		<p class="empty m-0 text-[0.78rem] text-muted">{m.osintEvidenceEmpty()}</p>
	{:else}
		<ul class="records grid grid-cols-[minmax(0,1fr)] gap-[0.3rem]">
			{#each records as record (record.id)}
				<li>
					<details class="rounded-[0.7rem] border border-line bg-page-2">
						<summary
							class="flex min-w-0 cursor-pointer list-none items-center gap-[0.35rem] px-2 py-[0.4rem] [&::-webkit-details-marker]:hidden"
						>
							<span
								class="seq flex-none rounded-full bg-accent-soft px-[0.35rem] py-[0.02rem] text-xs font-extrabold text-accent tabular-nums"
								>#{record.seq}</span
							>
							<span
								class="kind flex-none rounded-full border border-line bg-card px-[0.35rem] py-[0.02rem] text-xs font-extrabold text-muted uppercase"
								>{originLabel(record.kind)}</span
							>
							<span class="title min-w-0 flex-1 truncate text-xs font-bold text-strong"
								>{record.title}</span
							>
							{#if record.admiralty}
								<span class="grade flex-none text-xs font-extrabold text-accent"
									>{admiraltyCode(record.admiralty)}</span
								>
							{/if}
							<time
								class="time flex-none text-xs text-muted tabular-nums opacity-80"
								datetime={record.capturedAt}
								title={record.capturedAt}>{record.capturedAt.slice(5, 16).replace('T', ' ')}</time
							>
						</summary>
						<div class="body grid gap-[0.4rem] border-t border-line p-2">
							<dl class="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-[0.15rem] text-xs">
								<dt class="font-extrabold text-muted">{m.osintEvidenceTarget()}</dt>
								<dd class="m-0 text-ink [overflow-wrap:anywhere]">{record.target}</dd>
								<dt class="font-extrabold text-muted">SHA-512</dt>
								<dd
									class="hash m-0 flex items-center gap-[0.3rem] text-ink [overflow-wrap:anywhere] font-mono text-xs"
								>
									{record.sha512}
									<button
										type="button"
										class="copy grid size-[1.4rem] flex-none place-items-center rounded-[0.35rem] text-muted hover:bg-accent-soft hover:text-accent"
										onclick={() => copyHash(record.sha512)}
										aria-label={m.osintCopyHash()}
										title={m.osintCopyHash()}
									>
										<IconCopy />
									</button>
								</dd>
								<dt class="font-extrabold text-muted">{m.osintEvidencePrev()}</dt>
								<dd
									class="hash m-0 flex items-center gap-[0.3rem] text-ink [overflow-wrap:anywhere] font-mono text-xs"
								>
									{record.prevSha ? shortHash(record.prevSha) : '∅'}
								</dd>
							</dl>
							<!-- svelte-ignore a11y_no_noninteractive_tabindex -- long payload scrolls here -->
							<pre
								class="max-h-56 overflow-auto overscroll-contain whitespace-pre-wrap rounded-lg bg-page p-[0.45rem] text-xs leading-[1.45] text-muted [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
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
