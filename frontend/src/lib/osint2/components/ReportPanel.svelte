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

<section
	class="report grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-[0.6rem] rounded-2xl border border-line bg-card p-[0.8rem]"
	aria-labelledby="osint-report-title"
>
	<header class="flex flex-wrap items-center justify-between gap-[0.4rem]">
		<h2 id="osint-report-title" class="m-0 text-[0.95rem] font-extrabold text-strong">
			{m.osintReport()}
		</h2>
		<div class="actions flex gap-[0.3rem]">
			<button
				type="button"
				class="quiet inline-flex min-h-8 items-center gap-1 rounded-full border border-line px-[0.65rem] text-xs font-bold text-muted hover:border-accent hover:text-accent"
				onclick={copy}><IconCopy /> {m.osintCopy()}</button
			>
			<button
				type="button"
				class="quiet inline-flex min-h-8 items-center gap-1 rounded-full border border-line px-[0.65rem] text-xs font-bold text-muted hover:border-accent hover:text-accent"
				onclick={download}><IconDownload /> {m.osintDownload()}</button
			>
		</div>
	</header>
	<p class="hint m-0 text-xs leading-[1.4] text-muted">{m.osintReportHint()}</p>
	<pre
		class="rounded-[0.6rem] border border-line bg-page-2 p-[0.6rem] text-xs leading-[1.5] text-ink whitespace-pre-wrap [overflow-wrap:anywhere]">{report}</pre>
</section>
