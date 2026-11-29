<script lang="ts">
	import IconCheck from '~icons/lucide/check';
	import IconStar from '~icons/lucide/star';
	import IconCrown from '~icons/lucide/crown';
	import IconSparkles from '~icons/lucide/sparkles';
	import IconLoader from '~icons/lucide/loader-circle';
	import { invalidateAll } from '$app/navigation';
	import { m } from '#lib/paraglide/messages.js';
	import { PLANS, type PaidPlan } from '#lib/plans.js';
	import { formatDate } from '#lib/date.js';
	import { getInitData, openInvoice } from '#lib/telegram.js';

	interface Props {
		plan: string;
		role: string;
		exp: number;
		telegram: boolean;
	}
	let { plan, role, exp, telegram }: Props = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	let busy = $state(false);
	let notice = $state('');
	let activating = $state<PaidPlan | null>(null);

	async function activate(selected: PaidPlan) {
		activating = selected;
		notice = '';
		try {
			const response = await fetch('/api/stars', {
				method: 'POST',
				headers: {
					'content-type': 'application/json',
					'x-telegram-init-data': getInitData()
				},
				body: JSON.stringify({ action: 'activate', plan: selected })
			});
			if (!response.ok) {
				notice = s('profileActivateFailed');
				return;
			}
			notice = s('planThanks');
			await invalidateAll();
		} catch {
			notice = s('profileActivateFailed');
		} finally {
			activating = null;
		}
	}

	async function subscribe(selected: PaidPlan) {
		busy = true;
		notice = '';
		try {
			const response = await fetch('/api/stars', {
				method: 'POST',
				headers: {
					'content-type': 'application/json',
					'x-telegram-init-data': getInitData()
				},
				body: JSON.stringify({ action: 'invoice', plan: selected })
			});
			if (!response.ok) throw new Error(s('invoiceFailed'));
			const { url } = await response.json();
			openInvoice(url, (status) => {
				if (status === 'paid') void activate(selected);
			});
		} catch (cause) {
			notice = cause instanceof Error ? cause.message : s('invoiceFailed');
		} finally {
			busy = false;
		}
	}
</script>

<section class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
	<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
		<IconSparkles class="size-5 text-[var(--accent)]" />
		{s('plansTitle')}
	</h2>
	<p class="mt-1 text-sm text-[var(--muted)]">{s('plansText')}</p>
	{#if plan !== 'free'}
		<p
			class="mt-3 inline-flex items-center gap-2 rounded-full bg-[var(--accent-soft)] px-4 py-2 text-sm font-bold"
		>
			<IconCheck class="size-4" />
			{s('currentPlan')}: {role}
			{#if exp}· {s('activeUntil')} {formatDate(exp)}{/if}
		</p>
	{/if}
	{#if notice}<p class="mt-3 text-sm font-semibold text-[var(--accent)]">{notice}</p>{/if}
	<div class="mt-4 grid gap-4 sm:grid-cols-2">
		{#each Object.entries(PLANS) as [id, details] (id)}
			{@const selected = id as PaidPlan}
			<div class="flex flex-col rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-4">
				<div class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
					{#if id === 'max'}
						<IconCrown class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{:else}
						<IconStar class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{/if}
					{s(id === 'pro' ? 'planPro' : 'planMax')}
				</div>
				<ul class="mt-3 flex-1 space-y-1 text-sm text-[var(--muted)]">
					{#each details.features as feature}
						<li class="flex items-center gap-2"><IconCheck class="size-4" /> {s(feature)}</li>
					{/each}
				</ul>
				<a
					href="https://t.me/MilitaerBot?start=buy_{selected}"
					target="_blank"
					rel="noopener noreferrer"
					aria-disabled={busy}
					class="btn mt-4 w-full btn-primary btn-sm"
					onclick={(event) => {
						if (getInitData()) {
							event.preventDefault();
							void subscribe(selected);
						}
					}}
				>
					<IconStar class="size-4" aria-hidden="true" />
					{s('subscribe')} · {details.stars} ⭐ / {s('perMonth')}
				</a>
			</div>
		{/each}
	</div>
	{#if telegram && plan === 'free'}
		<p class="mt-4 text-xs text-[var(--muted)]">{s('profileActivateHint')}</p>
		<div class="mt-2 flex flex-wrap gap-2">
			{#each Object.keys(PLANS) as id (id)}
				<button
					type="button"
					disabled={activating !== null}
					class="inline-flex items-center gap-2 rounded-full border border-[var(--line)] px-4 py-2 text-sm font-bold transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50"
					onclick={() => void activate(id as PaidPlan)}
				>
					{#if activating === id}
						<IconLoader class="size-4 animate-spin" aria-hidden="true" />
					{:else}
						<IconCheck class="size-4" aria-hidden="true" />
					{/if}
					{s('profileActivate')} · {s(id === 'pro' ? 'planPro' : 'planMax')}
				</button>
			{/each}
		</div>
	{/if}
</section>
