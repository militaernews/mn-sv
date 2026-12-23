<script lang="ts">
	/** What needs somebody's attention, most severe first, each with the way to fix it. */
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import IconCircleCheck from '~icons/lucide/circle-check';
	import IconChevronRight from '~icons/lucide/chevron-right';
	import IconClock from '~icons/lucide/clock';
	import IconTriangleAlert from '~icons/lucide/triangle-alert';
	import { ago } from '#lib/convert/time.js';
	import { formatBytes } from '#lib/format.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { Area, Attention, Severity } from './attention.js';
	import { serviceAffects, serviceName } from './labels.js';

	let { findings, now }: { findings: Attention[]; now: number } = $props();

	const SHOW = 5;
	let all = $state(false);
	const shown = $derived(all ? findings : findings.slice(0, SHOW));

	const ICONS = { bad: IconCircleAlert, warn: IconTriangleAlert, info: IconClock };
	const LEVELS: [Severity, (inputs: { count: string }) => string][] = [
		['bad', m.adminFindingsBad],
		['warn', m.adminFindingsWarn],
		['info', m.adminFindingsInfo]
	];
	const AREAS: Record<Area, () => string> = {
		services: m.adminHealthServices,
		server: m.adminHealthServer,
		collectors: m.adminNavCollectors,
		invites: m.adminInvitesTitle,
		gifts: m.adminNavGifts
	};
	const PARTS = { cpu: m.adminHealthCpu, memory: m.adminHealthMemory, disk: m.adminHealthDisk };

	const locale = $derived(localeState.value);
	const number = (value: number) => full(value, locale);
	const when = (at: number) => ago(at, now, locale);

	/** A finding in words: what it is, and what it means or what helps. */
	function words(finding: Attention): [title: string, text: string] {
		switch (finding.kind) {
			case 'config':
				return finding.missing === 'address'
					? [m.adminFindAddress(), m.adminHealthNoApiUrl()]
					: [m.adminFindKey(), m.adminHealthNoToken()];
			case 'unread':
				return [m.adminFindUnread({ area: AREAS[finding.area]() }), m.adminFindUnreadText()];
			case 'service':
				return [
					m.adminFindService({ name: serviceName(finding.name) }),
					serviceAffects(finding.name) ?? (finding.status ? `HTTP ${finding.status}` : '')
				];
			case 'load':
				return [
					`${PARTS[finding.part]()}: ${Math.round(finding.percent)} %`,
					finding.freeBytes === null
						? m.adminFindLoadText()
						: `${formatBytes(finding.freeBytes)} ${m.adminHealthAvailable()}`
				];
			case 'silent':
				return [
					m.adminFindSilent({ name: finding.name }),
					finding.since === null
						? m.adminFindNeverText()
						: m.adminFindSilentText({ ago: when(finding.since) })
				];
			case 'slots':
				return [
					m.adminFindSlots({
						name: finding.name,
						left: number(finding.left),
						limit: number(finding.limit)
					}),
					m.adminFindSlotsText()
				];
			case 'collectorError':
				return [m.adminFindCollectorError({ name: finding.name }), finding.text];
			case 'notJoined':
				return [
					m.adminFindNotJoined({ name: finding.name, count: number(finding.count) }),
					m.adminFindNotJoinedText()
				];
			case 'unassigned':
				return [
					m.adminFindUnassigned({ count: number(finding.count) }),
					m.adminFindUnassignedText()
				];
			case 'crawl':
				return [
					m.adminFindCrawl({ failed: number(finding.failed), total: number(finding.total) }),
					m.adminFindCrawlText({ ago: when(finding.at) })
				];
			case 'errors':
				return [
					m.adminFindErrors({ count: number(finding.count) }),
					m.adminFindErrorsText({ ago: when(finding.last) })
				];
			case 'inviteEnds':
				return [
					m.adminFindInvite({ name: finding.name }),
					m.adminFindEnds({ when: when(finding.at) })
				];
			case 'giftEnds':
				return [
					m.adminFindGift({ code: finding.code }),
					m.adminFindEnds({ when: when(finding.at) })
				];
			case 'giftRunsOut':
				return [
					m.adminFindGiftLow({ code: finding.code }),
					m.adminFindGiftLowText({ count: number(finding.left) })
				];
		}
	}
</script>

<section class="attention" aria-labelledby="attention" data-tone={findings[0]?.severity ?? 'ok'}>
	<header>
		{#if findings.length}
			<h2 id="attention">{m.adminAttention()}</h2>
			<ul class="flex flex-wrap gap-1.5">
				{#each LEVELS as [severity, text] (severity)}
					{const count = $derived(findings.filter((item) => item.severity === severity).length)}
					{#if count}
						<li class="admin-pill" data-tone={severity}>{text({ count: number(count) })}</li>
					{/if}
				{/each}
			</ul>
		{:else}
			<IconCircleCheck class="size-7 shrink-0 text-[var(--tone)]" aria-hidden="true" />
			<div>
				<h2 id="attention">{m.adminAttentionClear()}</h2>
				<p class="mt-0.5 text-sm text-[var(--muted)]">{m.adminAttentionClearText()}</p>
			</div>
		{/if}
	</header>
	{#if findings.length}
		<ul class="findings">
			{#each shown as finding, index (index)}
				{const Icon = $derived(ICONS[finding.severity])}
				{const [title, text] = $derived(words(finding))}
				<li>
					<a href={finding.href} data-tone={finding.severity}>
						<Icon class="mt-0.5 size-5 shrink-0 text-[var(--tone)]" aria-hidden="true" />
						<span class="min-w-0 grow">
							<strong>{title}</strong>
							{#if text}<span class="text">{text}</span>{/if}
						</span>
						<IconChevronRight class="go size-4 shrink-0 self-center" aria-hidden="true" />
					</a>
				</li>
			{/each}
		</ul>
		{#if findings.length > SHOW}
			<button type="button" class="more" onclick={() => (all = !all)} aria-expanded={all}>
				{all ? m.showLess() : m.intelShowAll({ count: findings.length })}
			</button>
		{/if}
	{/if}
</section>

<style>
	.attention {
		overflow: hidden;
		border: 1px solid color-mix(in oklab, var(--tone) 45%, var(--line));
		border-radius: 1.125rem;
		background: var(--card);
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
		background: color-mix(in oklab, var(--tone) 9%, var(--card));
		padding: 0.875rem 1.25rem;
	}
	h2 {
		font-size: 1rem;
		font-weight: 800;
		color: var(--strong);
	}
	.findings > li {
		border-top: 1px solid var(--line);
	}
	a {
		display: flex;
		gap: 0.75rem;
		padding: 0.75rem 1.25rem;
		transition: background-color 150ms ease;
	}
	a:hover {
		background: var(--accent-soft);
	}
	a:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -3px;
	}
	strong {
		display: block;
		font-size: 0.925rem;
		line-height: 1.35;
		overflow-wrap: anywhere;
		color: var(--strong);
	}
	.text {
		display: block;
		margin-top: 0.1rem;
		font-size: 0.85rem;
		line-height: 1.45;
		text-wrap: pretty;
		overflow-wrap: anywhere;
		color: var(--muted);
	}
	a :global(.go) {
		color: var(--muted);
		transition: transform 150ms ease;
	}
	a:hover :global(.go) {
		transform: translateX(3px);
		color: var(--accent);
	}
	.more {
		width: 100%;
		min-height: 2.75rem;
		border-top: 1px solid var(--line);
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--accent);
	}
	.more:hover {
		background: var(--accent-soft);
	}
	@media (max-width: 26rem) {
		header,
		a {
			padding-inline: 1rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		a,
		a :global(.go) {
			transition: none;
		}
	}
</style>
