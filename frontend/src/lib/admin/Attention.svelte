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

<section
	class="overflow-hidden rounded-card border border-[color-mix(in_oklab,var(--tone)_45%,var(--line))] bg-card"
	aria-labelledby="attention"
	data-tone={findings[0]?.severity ?? 'ok'}
>
	<header
		class="flex flex-wrap items-center gap-x-3 gap-y-2 bg-[color-mix(in_oklab,var(--tone)_9%,var(--card))] px-5 py-3.5 max-[26rem]:px-4"
	>
		{#if findings.length}
			<h2 id="attention" class="text-base font-extrabold text-strong">{m.adminAttention()}</h2>
			<ul class="flex flex-wrap gap-1.5">
				{#each LEVELS as [severity, text] (severity)}
					{const count = $derived(findings.filter((item) => item.severity === severity).length)}
					{#if count}
						<li
							class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
							data-tone={severity}
						>
							{text({ count: number(count) })}
						</li>
					{/if}
				{/each}
			</ul>
		{:else}
			<IconCircleCheck class="size-7 shrink-0 text-[var(--tone)]" aria-hidden="true" />
			<div>
				<h2 id="attention" class="text-base font-extrabold text-strong">
					{m.adminAttentionClear()}
				</h2>
				<p class="mt-0.5 text-sm text-muted">{m.adminAttentionClearText()}</p>
			</div>
		{/if}
	</header>
	{#if findings.length}
		<ul>
			{#each shown as finding, index (index)}
				{const Icon = $derived(ICONS[finding.severity])}
				{const [title, text] = $derived(words(finding))}
				<li class="border-t border-line">
					<a
						class="group flex gap-3 px-5 py-3 transition-colors duration-150 ease-[ease] hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-accent max-[26rem]:px-4 motion-reduce:transition-none"
						href={finding.href}
						data-tone={finding.severity}
					>
						<Icon class="mt-0.5 size-5 shrink-0 text-[var(--tone)]" aria-hidden="true" />
						<span class="min-w-0 grow">
							<strong
								class="block text-[0.925rem] leading-[1.35] [overflow-wrap:anywhere] text-strong"
								>{title}</strong
							>
							{#if text}<span
									class="mt-[0.1rem] block text-[0.85rem] leading-[1.45] text-pretty [overflow-wrap:anywhere] text-muted"
									>{text}</span
								>{/if}
						</span>
						<IconChevronRight
							class="size-4 shrink-0 self-center text-muted transition-transform duration-150 ease-[ease] group-hover:translate-x-[3px] group-hover:text-accent motion-reduce:transition-none"
							aria-hidden="true"
						/>
					</a>
				</li>
			{/each}
		</ul>
		{#if findings.length > SHOW}
			<button
				type="button"
				class="w-full min-h-11 border-t border-line text-[0.85rem] font-bold text-accent hover:bg-accent-soft"
				onclick={() => (all = !all)}
				aria-expanded={all}
			>
				{all ? m.showLess() : m.intelShowAll({ count: findings.length })}
			</button>
		{/if}
	{/if}
</section>
