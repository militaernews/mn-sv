/** A case as a Markdown report, ready to paste into a dossier.
 *
 * Pure: every heading and every type name is passed in, so the same data can
 * be reported in the reader's language without this module knowing the
 * message catalog. Nothing is sent anywhere - the report is built and
 * downloaded in the browser. */
import { admiraltyCode, weakestGrade } from './admiralty.js';
import type {
	OsintCase,
	RelationType,
	EntityType,
	EvidenceArtifact,
	ResearchResult
} from './types.js';
import type { ProofPath } from './graph.js';

export interface ReportLabels {
	generated: (
		date: string,
		counts: { entities: number; edges: number; evidence: number }
	) => string;
	entities: string;
	relations: string;
	evidence: string;
	research: string;
	noEntities: string;
	noEvidence: string;
	noResearch: string;
	result: (result: ResearchResult) => string;
	type: (type: EntityType) => string;
	relation: (relation: RelationType) => string;
	grade: (code: string) => string;
	ungraded: string;
	fields: string;
	notes: string;
	links: string;
	weakest: (code: string) => string;
	confidence: (percent: number) => string;
	chainNone: string;
	chainFrom: (from: string, to: string) => string;
	verified: string;
	notVerified: string;
}

const cell = (value: string) => value.replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');

const gradeOf = (code: string | null) => (code ? code : '–');

export interface ReportInput {
	osintCase: OsintCase;
	evidence: EvidenceArtifact[];
	chain?: ProofPath | null;
	labels: ReportLabels;
	/** ISO timestamp; defaults to now. */
	at?: string;
	/** Result of the last chain verification, when one ran in this session. */
	chainVerified?: boolean | null;
}

export function caseReport({
	osintCase,
	evidence,
	chain,
	labels,
	at,
	chainVerified
}: ReportInput): string {
	const stamp = at ?? new Date().toISOString();
	const entityById = new Map(osintCase.entities.map((entity) => [entity.id, entity]));
	const lines: string[] = [
		`# ${osintCase.name}`,
		'',
		...(osintCase.description ? [osintCase.description, ''] : []),
		`_${labels.generated(stamp.slice(0, 10), {
			entities: osintCase.entities.length,
			edges: osintCase.edges.length,
			evidence: evidence.length
		})}_`,
		''
	];

	lines.push(`## ${labels.entities}`, '');
	if (osintCase.entities.length === 0) {
		lines.push(labels.noEntities, '');
	}
	for (const entity of osintCase.entities) {
		const code = entity.admiralty ? admiraltyCode(entity.admiralty) : null;
		lines.push(
			`### ${entity.label} · ${labels.type(entity.type)} · ${code ? labels.grade(code) : labels.ungraded}`
		);
		if (Object.keys(entity.fields).length) {
			lines.push('', `**${labels.fields}**`, '');
			for (const [key, value] of Object.entries(entity.fields)) {
				if (value.trim()) lines.push(`- ${key}: ${value}`);
			}
		}
		if (entity.notes.trim()) lines.push('', `**${labels.notes}**`, '', entity.notes.trim());
		const links = entity.provenance.map((entry) => `${entry.kind}: ${entry.label}`);
		if (links.length)
			lines.push('', `**${labels.links}**`, '', ...links.map((item) => `- ${item}`));
		lines.push('');
	}

	lines.push(`## ${labels.relations}`, '');
	for (const edge of osintCase.edges) {
		const from = entityById.get(edge.from)?.label ?? edge.from;
		const to = entityById.get(edge.to)?.label ?? edge.to;
		lines.push(
			`- ${from} --${labels.relation(edge.relation)}--> ${to} (${labels.confidence(Math.round(edge.confidence * 100))})`
		);
	}
	lines.push('');

	if (chain) {
		const from = entityById.get(chain.nodeIds[0])?.label ?? chain.nodeIds[0];
		const to = entityById.get(chain.nodeIds.at(-1) ?? '')?.label ?? '';
		lines.push(`## ${labels.chainFrom(from, to)}`, '');
		if (chain.nodeIds.length <= 1) {
			lines.push(labels.chainNone, '');
		} else {
			chain.nodeIds.forEach((nodeId, index) => {
				const entity = entityById.get(nodeId);
				const code = entity?.admiralty ? admiraltyCode(entity.admiralty) : null;
				lines.push(
					`${index + 1}. ${entity?.label ?? nodeId} (${entity ? labels.type(entity.type) : '?'} · ${gradeOf(code)})`
				);
				const step = chain.steps[index];
				if (step) {
					lines.push(
						`   ↓ ${labels.relation(step.relation)} · ${labels.confidence(Math.round(step.confidence * 100))}`
					);
				}
			});
			const weak = weakestGrade(chain.nodeIds.map((id) => entityById.get(id)?.admiralty ?? null));
			if (weak) lines.push('', labels.weakest(admiraltyCode(weak)));
			lines.push('');
		}
	}

	lines.push(`## ${labels.research}`, '');
	const researchLog = osintCase.researchLog ?? [];
	if (researchLog.length === 0) lines.push(labels.noResearch, '');
	else {
		for (const entry of [...researchLog].sort((a, b) => a.at.localeCompare(b.at))) {
			const target = entityById.get(entry.targetId)?.label;
			const source = entry.url ? `[${entry.source || entry.url}](${entry.url})` : entry.source;
			const parts = [
				`- ${entry.at.slice(0, 16).replace('T', ' ')}`,
				`**${labels.result(entry.result)}**`,
				source,
				`\`${entry.query.replace(/`/g, "'")}\``,
				target ? `→ ${target}` : '',
				entry.note.trim() ? `— ${entry.note.trim().replace(/\s*\n\s*/g, ' ')}` : ''
			].filter(Boolean);
			lines.push(parts.join(' · '));
		}
		lines.push('');
	}

	lines.push(`## ${labels.evidence}`, '');
	if (evidence.length === 0) lines.push(labels.noEvidence, '');
	else {
		if (chainVerified !== undefined && chainVerified !== null) {
			lines.push(chainVerified ? labels.verified : labels.notVerified, '');
		}
		lines.push('| # | Time | Kind | Title | SHA-512 |', '| --- | --- | --- | --- | --- |');
		for (const artifact of [...evidence].sort((a, b) => a.seq - b.seq)) {
			lines.push(
				`| ${artifact.seq} | ${artifact.capturedAt} | ${artifact.kind} | ${cell(artifact.title)} | \`${artifact.sha512.slice(0, 24)}…\` |`
			);
		}
		lines.push('');
	}
	return lines.join('\n');
}
