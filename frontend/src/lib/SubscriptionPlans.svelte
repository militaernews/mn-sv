<script lang="ts">
	import IconCheck from '~icons/lucide/check';
	import IconCrown from '~icons/lucide/crown';
	import IconSparkles from '~icons/lucide/sparkles';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import { m } from '#lib/paraglide/messages.js';
	import { PLANS, type PaidPlan } from '#lib/plans.js';
	import { formatDate } from '#lib/date.js';

	interface Props {
		plan: string;
		role: string;
		exp: number;
		telegram: boolean;
		showHeading?: boolean;
	}
	let { plan, role, exp, telegram, showHeading = true }: Props = $props();
	const FEATURE_TEXT: Record<string, () => string> = {
		planExports: m.planExports,
		planHistory: m.planHistory,
		planBranding: m.planBranding,
		planTeam: m.planTeam,
		planPriority: m.planPriority
	};
</script>

<section class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
	{#if showHeading}
		<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
			<IconSparkles class="size-5 text-[var(--accent)]" />
			{m.plansTitle()}
		</h2>
		<p class="mt-1 text-sm text-[var(--muted)]">{m.plansText()}</p>
	{/if}
	{#if plan !== 'free'}
		<p
			class="mt-3 inline-flex items-center gap-2 rounded-full bg-[var(--accent-soft)] px-4 py-2 text-sm font-bold"
		>
			<IconCheck class="size-4" />
			{m.currentPlan()}: {role}
			{#if exp}· {m.activeUntil()} {formatDate(exp)}{/if}
		</p>
	{/if}
	<div class="mt-4 grid gap-4 sm:grid-cols-2">
		{#each Object.entries(PLANS) as [id, details] (id)}
			{const selected = $derived(id as PaidPlan)}
			{const isMax = $derived(id === 'max')}
			<div
				class="flex flex-col rounded-xl border p-4 {isMax
					? 'border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_8%,var(--bg-2))] shadow-[0_10px_30px_color-mix(in_srgb,var(--accent)_16%,transparent)]'
					: 'border-[var(--line)] bg-[var(--bg-2)]'}"
			>
				<div class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
					{#if isMax}
						<IconCrown class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{:else}
						<IconSparkles class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{/if}
					{isMax ? m.planMax() : m.planPro()}
					{#if isMax}
						<span class="ml-auto badge badge-sm font-bold badge-primary">{m.planMaxBadge()}</span>
					{/if}
				</div>
				{#if isMax}
					<p class="mt-1 text-xs font-bold tracking-wider text-[var(--accent)] uppercase">
						{m.planMaxPlus()}
					</p>
				{/if}
				<ul class="mt-3 flex-1 space-y-1 text-sm text-[var(--muted)]">
					{#each details.features as feature}
						<li class="flex items-center gap-2">
							<IconCheck class="size-4 {isMax ? 'text-[var(--accent)]' : ''}" />
							{FEATURE_TEXT[feature]?.() ?? ''}
						</li>
					{/each}
				</ul>
				<a
					href="https://t.me/MilitaerBot?start=buy_{selected}"
					target="_blank"
					rel="noopener noreferrer"
					class="btn btn-sm mt-4 w-full {isMax ? 'btn-primary' : 'btn-outline btn-primary'}"
				>
					<span class="tg-star" aria-hidden="true"></span>
					<span class={isMax ? 'text-base font-extrabold' : ''}
						>{details.stars} / {m.perMonth()}</span
					>
					<IconArrowRight class="ml-auto size-4" aria-hidden="true" />
				</a>
			</div>
		{/each}
	</div>
	{#if !telegram}
		<p class="mt-4 text-xs text-[var(--muted)]">{m.planBotHint()}</p>
	{/if}
</section>
