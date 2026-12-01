<script lang="ts">
	import { enhance } from '$app/forms';
	import IconGift from '~icons/lucide/gift';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import IconHistory from '~icons/lucide/history';
	import SeoHead from '#lib/SeoHead.svelte';
	import ActionNotice from '#lib/admin/ActionNotice.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import type { AdminActionResult } from '#lib/admin/section.js';
	import { formatDateTime } from '#lib/date.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let busy = $state(false);
	let copied = $state(false);

	const created = $derived(
		form && 'url' in form && form.ok && form.url && form.code
			? { url: form.url, code: form.code, kind: form.kind ?? '', days: form.days ?? 0 }
			: null
	);
	const failure = $derived(form && !form.ok ? (form as AdminActionResult) : null);
	const kindLabel = (kind: string) =>
		kind === 'pro'
			? m.adminGiftsKindPro()
			: kind === 'max'
				? m.adminGiftsKindMax()
				: m.adminGiftsKindReset();

	async function copy(text: string) {
		try {
			await navigator.clipboard.writeText(text);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {
			copied = false;
		}
	}
</script>

<SeoHead title={m.adminNavGifts()} description={m.adminGiftsText()} path="/admin/gifts" />

<h1 class="text-2xl font-extrabold tracking-tight text-[var(--strong)] sm:text-3xl">
	{m.adminNavGifts()}
</h1>
<p class="mt-1 text-sm text-[var(--muted)]">{m.adminGiftsText()}</p>

<div class="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
	<AdminCard title={m.adminGiftsCreate()} icon={IconGift} id="gift-create">
		{#snippet children()}
			<form
				method="POST"
				action="?/create"
				class="space-y-3"
				use:enhance={() => {
					busy = true;
					copied = false;
					return async ({ update }) => {
						await update();
						busy = false;
					};
				}}
			>
				<label class="admin-field">
					<span>{m.adminGiftsKind()}</span>
					<select name="kind" class="admin-input">
						<option value="pro">{m.adminGiftsKindPro()}</option>
						<option value="max">{m.adminGiftsKindMax()}</option>
						<option value="reset">{m.adminGiftsKindReset()}</option>
					</select>
				</label>
				<label class="admin-field">
					<span>{m.adminGiftsDays()}</span>
					<input name="days" class="admin-input" type="number" min="1" max="90" value="30" />
				</label>
				<label class="admin-field">
					<span>{m.adminGiftsCode()}</span>
					<input
						name="code"
						class="admin-input font-mono"
						pattern="[A-Za-z0-9_\-]{'{'}4,64{'}'}"
						maxlength="64"
						autocomplete="off"
						placeholder="SUMMER-2026"
						aria-describedby="gift-code-hint"
					/>
					<small id="gift-code-hint" class="mt-1 block text-xs text-[var(--muted)]">
						{m.adminGiftsCodeHint()}
					</small>
				</label>
				<button type="submit" class="admin-button w-full" disabled={busy}>
					{busy ? m.adminSaving() : m.adminGiftsCreate()}
				</button>
			</form>
			<ActionNotice result={failure} />
		{/snippet}
	</AdminCard>

	<div class="space-y-4">
		{#if created}
			<AdminCard title={m.adminGiftsCreated()} icon={IconCheck} id="gift-created">
				{#snippet children()}
					<div aria-live="polite">
						<p class="font-mono text-lg font-bold break-all text-[var(--accent)] select-all">
							{created.code}
						</p>
						<p class="mt-1 text-sm text-[var(--muted)]">
							{kindLabel(created.kind)} · {m.adminUsageDays({ days: created.days })}
						</p>
						<p class="mt-2 font-mono text-xs break-all text-[var(--muted)]">{created.url}</p>
						<button type="button" class="admin-button-quiet mt-3" onclick={() => copy(created.url)}>
							{#if copied}
								<IconCheck class="size-4" aria-hidden="true" />{m.adminCopied()}
							{:else}
								<IconCopy class="size-4" aria-hidden="true" />{m.adminCopyLink()}
							{/if}
						</button>
					</div>
				{/snippet}
			</AdminCard>
		{/if}

		<AdminCard
			title={m.adminGiftsRecent()}
			icon={IconHistory}
			description={m.adminGiftsRecentText()}
			section={data.recent}
			id="gift-recent"
		>
			{#snippet children(recent)}
				{#if recent.length}
					<ul class="divide-y divide-[var(--line)] text-sm">
						{#each recent as gift, index (index)}
							<li class="flex flex-wrap items-center gap-2 py-2">
								<code class="font-mono text-xs break-all">{gift.code}</code>
								<span class="admin-pill">{kindLabel(gift.kind)}</span>
								<span class="ml-auto font-mono text-xs text-[var(--muted)]">
									{formatDateTime(gift.at)}
								</span>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="admin-empty">{m.adminGiftsRecentEmpty()}</p>
				{/if}
			{/snippet}
		</AdminCard>
	</div>
</div>
