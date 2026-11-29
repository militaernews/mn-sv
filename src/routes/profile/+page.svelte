<script lang="ts">
	import IconUser from '~icons/lucide/user-round';
	import IconBook from '~icons/lucide/book-open';
	import IconStar from '~icons/lucide/star';
	import IconImage from '~icons/lucide/image';
	import IconGift from '~icons/lucide/gift';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { formatDate } from '#lib/date.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	let copied = $state(false);
	let watermark = $state('mn');
	let watermarkData = $state('');

	$effect(() => {
		if (typeof localStorage === 'undefined') return;
		watermark = localStorage.getItem('mn-watermark') ?? 'mn';
		watermarkData = localStorage.getItem('mn-watermark-data') ?? '';
	});

	const canCustom = $derived(data.canBrand);
	const lang = $derived(localeState.value === 'de' ? 'de' : 'en');

	function saveWatermark() {
		localStorage.setItem('mn-watermark', watermark);
		if (watermarkData) localStorage.setItem('mn-watermark-data', watermarkData);
	}

	function pickWatermark(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => {
			watermarkData = String(reader.result ?? '');
			watermark = 'custom';
			saveWatermark();
		};
		reader.readAsDataURL(file);
	}

	async function copyLink() {
		try {
			await navigator.clipboard.writeText(data.referral.url);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {}
	}
</script>

{#key localeState.value}
	<SeoHead title={s('profileTitle')} description={s('profileText')} path="/profile" />
	<main class="mx-auto max-w-3xl px-4 py-12 sm:px-6">
		<a href="/" class="text-sm font-semibold text-[var(--muted)] hover:text-[var(--accent)]">
			← {s('navHome')}
		</a>
		<h1
			class="mt-5 flex items-center gap-3 text-3xl font-extrabold text-[var(--strong)] sm:text-4xl"
		>
			<IconUser class="size-8 text-[var(--accent)]" />
			{s('profileTitle')}
		</h1>
		<p class="mt-2 text-[var(--muted)]">{s('profileText')}</p>

		{#if !data.user}
			<p
				class="mt-8 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 text-sm text-[var(--muted)]"
			>
				{s('profileNoAccess')}
			</p>
		{/if}

		<section class="mt-8 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
			<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
				<IconStar class="size-5 text-[var(--accent)]" />
				{s('profilePlan')}
			</h2>
			<p class="mt-3 text-2xl font-extrabold text-[var(--accent)] uppercase">{data.role}</p>
			{#if data.exp}
				<p class="mt-1 text-sm text-[var(--muted)]">
					{s('profileActiveUntil')}: {formatDate(data.exp)}
				</p>
			{/if}
			<p class="mt-1 text-sm text-[var(--muted)]">
				{s('profileUsesToday')}: {data.usage.unlimited
					? '∞'
					: `${data.usage.used} / ${data.usage.limit}`}
			</p>
			<a
				href="/settings"
				class="mt-4 inline-block text-sm font-bold text-[var(--accent)] hover:underline"
			>
				{s('navSettings')} →
			</a>
			{#if data.canManage}
				<a
					href="/admin"
					class="mt-4 ml-5 inline-block text-sm font-bold text-[var(--accent)] hover:underline"
				>
					Admin & Telemetrie →
				</a>
			{/if}
		</section>

		<section class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
			<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
				<IconBook class="size-5 text-[var(--accent)]" />
				{s('profileDocs')}
			</h2>
			<ul class="mt-3 grid gap-2 sm:grid-cols-2">
				{#each data.docs as doc}
					<li>
						<a
							href={doc.href}
							class="block rounded-xl border border-[var(--line)] p-3 transition hover:border-[var(--accent)]"
						>
							<strong class="block text-sm">{doc.name[lang]}</strong>
							<span class="text-xs text-[var(--muted)]">{doc.summary[lang]}</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>

		{#if canCustom}
			<section class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
				<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
					<IconImage class="size-5 text-[var(--accent)]" />
					{s('profileWatermark')}
				</h2>
				<p class="mt-2 text-sm text-[var(--muted)]">{s('profileWatermarkText')}</p>
				<div class="mt-4 flex flex-wrap items-center gap-3">
					<select class="select-bordered select" bind:value={watermark} onchange={saveWatermark}>
						<option value="mn">{s('brandWatermarkDefault')}</option>
						<option value="none">{s('brandWatermarkNone')}</option>
						<option value="custom">{s('brandWatermarkCustom')}</option>
					</select>
					{#if watermark === 'custom'}
						<input
							class="file-input-bordered file-input"
							type="file"
							accept="image/png,image/jpeg,image/webp,image/svg+xml"
							onchange={pickWatermark}
						/>
					{/if}
					<a href="/brand" class="btn btn-primary btn-sm">/brand</a>
				</div>
			</section>
		{/if}

		<section class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
			<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
				<IconGift class="size-5 text-[var(--accent)]" />
				{s('profileReferral')}
			</h2>
			<p class="mt-2 text-sm text-[var(--muted)]">{s('profileReferralText')}</p>
			{#if data.referral.url}
				<div class="mt-4 flex flex-wrap items-center gap-3">
					<code class="min-w-0 flex-1 overflow-x-auto rounded-lg bg-[var(--bg-2)] p-3 text-xs"
						>{data.referral.url}</code
					>
					<button class="btn btn-primary btn-sm" onclick={copyLink}>
						{#if copied}<IconCheck class="size-4" />{:else}<IconCopy class="size-4" />{/if}
						{copied ? s('profileCopied') : s('profileCopy')}
					</button>
				</div>
				<p class="mt-3 text-sm text-[var(--muted)]">
					{s('profileInvited')}: {data.referral.stats.invited} · {s('profileConverted')}: {data
						.referral.stats.converted}
				</p>
			{:else}
				<p class="mt-3 text-sm text-[var(--muted)]">{s('profileNoAccess')}</p>
			{/if}
		</section>
	</main>
{/key}
