<script lang="ts">
	/** The case as a Markdown report: entities, relations, the last chain and
	 *  every sealed evidence record with its hash. Built in the browser. */
	import { m } from '#lib/paraglide/messages.js';
	import { toasts } from '#lib/toast.svelte.js';
	import IconCopy from '~icons/lucide/copy';
	import IconDownload from '~icons/lucide/download';
	import { osint } from '../state.svelte.js';
	import { caseReport, type ReportLabels } from '../report.js';
	import { downloadText, safeFileName } from '../files.js';
	import { entityTypeLabel, relationLabel, researchResultLabel } from '../wording.js';

	const labels: ReportLabels = {
		generated: (date, counts) =>
			m.osintReportGenerated({
				date,
				entities: counts.entities,
				edges: counts.edges,
				evidence: counts.evidence
			}),
		entities: m.osintEntities(),
		relations: m.osintRelations(),
		evidence: m.osintEvidence(),
		research: m.osintResearchLog(),
		noEntities: m.osintNoEntities(),
		noEvidence: m.osintEvidenceEmpty(),
		noResearch: m.osintReportNoResearch(),
		result: researchResultLabel,
		type: entityTypeLabel,
		relation: relationLabel,
		grade: (code) => m.osintReportGrade({ code }),
		ungraded: m.osintAdmiraltyUnrated(),
		fields: m.osintFields(),
		notes: m.osintNotes(),
		links: m.osintProvenance(),
		weakest: (code) => m.osintChainWeakest({ code }),
		confidence: (percent) => m.osintReportConfidence({ percent }),
		chainNone: m.osintChainSame(),
		chainFrom: (from, to) => m.osintReportChain({ from, to }),
		verified: m.osintEvidenceVerifiedShort(),
		notVerified: m.osintEvidenceNotVerified()
	};

	const report = $derived(
		osint.active
			? caseReport({
					osintCase: osint.active,
					evidence: osint.evidence,
					chain: osint.lastChain,
					labels,
					chainVerified: osint.chainCheck ? osint.chainCheck.ok : null
				})
			: ''
	);

	async function copy() {
		try {
			await navigator.clipboard.writeText(report);
			toasts.show(m.osintReportCopied());
		} catch {
			toasts.show(m.osintCopyFailed(), { tone: 'error' });
		}
	}

	function download() {
		downloadText(
			safeFileName(`${osint.active?.name ?? 'case'} report`, 'md'),
			report,
			'text/markdown'
		);
	}
</script>

<section class="report" aria-labelledby="osint-report-title">
	<header>
		<h2 id="osint-report-title">{m.osintReport()}</h2>
		<div class="actions">
			<button type="button" class="quiet" onclick={copy}><IconCopy /> {m.osintCopy()}</button>
			<button type="button" class="quiet" onclick={download}
				><IconDownload /> {m.osintDownload()}</button
			>
		</div>
	</header>
	<p class="hint">{m.osintReportHint()}</p>
	<pre>{report}</pre>
</section>

<style>
	.report {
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
		margin: 0;
		color: var(--strong);
		font-size: 0.95rem;
		font-weight: 800;
	}
	.actions {
		display: flex;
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
	.quiet:hover {
		color: var(--accent);
		border-color: var(--accent);
	}
	.hint {
		margin: 0;
		color: var(--muted);
		font-size: 0.75rem;
		line-height: 1.4;
	}
	pre {
		max-height: 34rem;
		overflow: auto;
		border: 1px solid var(--line);
		border-radius: 0.6rem;
		background: var(--bg-2);
		padding: 0.6rem;
		color: var(--ink);
		font-size: 0.75rem;
		line-height: 1.5;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
</style>
