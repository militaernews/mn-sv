<script lang="ts">
	import IconLink from '~icons/lucide/link';
	import IconCopy from '~icons/lucide/copy';
	import IconTrash from '~icons/lucide/trash-2';
	import IconChart from '~icons/lucide/chart-column';
	import IconMouse from '~icons/lucide/mouse-pointer-click';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { enhance } from '$app/forms';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	let copied = $state<number | null>(null);
	async function copy(short: string, id: number) {
		try {
			await navigator.clipboard.writeText(short);
			copied = id;
			setTimeout(() => (copied = null), 1500);
		} catch {}
	}

	const maxPerDay = $derived(Math.max(1, ...data.stats.perDay.map((row) => row.clicks)));
	const formatDate = (ms: number) => new Date(ms).toLocaleString();
</script>

{#key localeState.value}
	<SeoHead title={s('fwdTitle')} description={s('fwdText')} path="/fwd" />

	<main class="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
		<section
			class="about-rise mt-5 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-sm"
		>
			<div class="about-ribbon h-1.5 w-full" aria-hidden="true"></div>
			<div class="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
				<img src="/img/fwd.svg" alt="" width="72" height="72" class="size-18 shrink-0" />
				<div>
					<div class="text-[0.7rem] font-bold tracking-widest text-[var(--accent)] uppercase">
						{s('navFwd')}
					</div>
					<h1 class="text-3xl font-extrabold tracking-tight sm:text-4xl">{s('fwdTitle')}</h1>
					<p class="mt-1 text-sm text-[var(--muted)] sm:text-base">{s('fwdText')}</p>
					<p class="mt-1 text-xs text-[var(--muted)]">{s('fwdProOnly')}</p>
				</div>
			</div>
		</section>

		{#if form?.error}
			<p
				class="mt-4 rounded-xl border border-[var(--line)] bg-[var(--card)] p-4 text-sm text-[var(--muted)]"
			>
				{s(form.error)}
			</p>
		{/if}
		{#if form?.success && 'short' in form}
			<p
				class="mt-4 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] p-4 text-sm font-semibold text-[var(--accent)]"
			>
				{s('fwdCreated')}: {form.short}
			</p>
		{/if}

		<section class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
			<h2 class="text-lg font-extrabold text-[var(--strong)]">{s('fwdShorten')}</h2>
			<form
				method="POST"
				action="?/create"
				use:enhance
				class="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
			>
				<label class="sr-only" for="fwd-target">{s('fwdTarget')}</label>
				<input
					id="fwd-target"
					name="target"
					type="url"
					required
					placeholder={s('fwdTarget')}
					class="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)]"
				/>
				<label class="sr-only" for="fwd-title">{s('fwdTitleField')}</label>
				<input
					id="fwd-title"
					name="title"
					required
					placeholder={s('fwdTitleField')}
					class="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)]"
				/>
				<button
					type="submit"
					class="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-bold text-[var(--accent-ink)] transition hover:brightness-110"
				>
					<IconLink class="size-4" aria-hidden="true" />
					{s('fwdShorten')}
				</button>
			</form>
		</section>

		<section class="mt-6 grid gap-4 sm:grid-cols-2">
			<div class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5">
				<div class="flex items-center gap-2 text-sm text-[var(--muted)]">
					<IconLink class="size-4 text-[var(--accent)]" aria-hidden="true" />
					{s('fwdTotalLinks')}
				</div>
				<p class="mt-2 text-3xl font-extrabold text-[var(--strong)]">{data.stats.links}</p>
			</div>
			<div class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5">
				<div class="flex items-center gap-2 text-sm text-[var(--muted)]">
					<IconMouse class="size-4 text-[var(--accent)]" aria-hidden="true" />
					{s('fwdTotalClicks')}
				</div>
				<p class="mt-2 text-3xl font-extrabold text-[var(--strong)]">{data.stats.clicks}</p>
			</div>
		</section>

		<section class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
			<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
				<IconChart class="size-5 text-[var(--accent)]" aria-hidden="true" />
				{s('fwdClicksPerDay')}
			</h2>
			{#if data.stats.perDay.length}
				<div class="mt-5 flex h-40 items-end gap-2" aria-label={s('fwdClicksPerDay')}>
					{#each [...data.stats.perDay].reverse() as row (row.day)}
						<div class="flex flex-1 flex-col items-center gap-1" title="{row.day}: {row.clicks}">
							<span class="text-[0.65rem] text-[var(--muted)]">{row.clicks}</span>
							<div
								class="w-full rounded-t bg-[var(--accent)]/80 transition-all"
								style:height={`${Math.max(4, (row.clicks / maxPerDay) * 100)}%`}
							></div>
							<span class="text-[0.6rem] text-[var(--muted)]">{row.day.slice(5)}</span>
						</div>
					{/each}
				</div>
			{:else}
				<p class="mt-3 text-sm text-[var(--muted)]">{s('fwdNoLinks')}</p>
			{/if}
		</section>

		<section class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
			<h2 class="text-lg font-extrabold text-[var(--strong)]">{s('fwdLinks')}</h2>
			{#if data.links.length}
				<ul class="mt-4 divide-y divide-[var(--line)]">
					{#each data.links as link (link.id)}
						<li class="flex flex-wrap items-center gap-3 py-3">
							<div class="min-w-0 flex-1">
								<a
									href={link.target}
									target="_blank"
									rel="noopener"
									class="font-semibold text-[var(--strong)] hover:text-[var(--accent)]"
								>
									{link.title}
								</a>
								<p class="truncate text-xs text-[var(--muted)]">{link.target}</p>
							</div>
							<code class="rounded-lg bg-[var(--code)] px-2 py-1 text-xs text-[var(--accent)]"
								>{link.short}</code
							>
							<button
								type="button"
								onclick={() => copy(link.short, link.id)}
								class="inline-flex items-center gap-1 rounded-full border border-[var(--line)] px-3 py-1.5 text-xs font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
							>
								<IconCopy class="size-3.5" aria-hidden="true" />
								{copied === link.id ? s('fwdCopied') : s('fwdCopy')}
							</button>
							<form method="POST" action="?/delete" use:enhance>
								<input type="hidden" name="id" value={link.id} />
								<button
									type="submit"
									aria-label={s('fwdDelete')}
									class="inline-flex items-center rounded-full border border-[var(--line)] p-2 text-[var(--muted)] transition hover:border-error hover:text-error"
								>
									<IconTrash class="size-3.5" aria-hidden="true" />
								</button>
							</form>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="mt-3 text-sm text-[var(--muted)]">{s('fwdNoLinks')}</p>
			{/if}
		</section>

		{#if data.stats.top.length}
			<section class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
				<h2 class="text-lg font-extrabold text-[var(--strong)]">{s('fwdTopLinks')}</h2>
				<ul class="mt-4 grid gap-2 sm:grid-cols-2">
					{#each data.stats.top as link (link.id)}
						<li
							class="flex items-center justify-between gap-3 rounded-xl bg-[var(--bg)] px-4 py-3 text-sm"
						>
							<span class="min-w-0 truncate text-[var(--ink)]">{link.title}</span>
							<span class="shrink-0 font-bold text-[var(--accent)]"
								>{link.clicks} {s('fwdClicks')}</span
							>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		<SiteFooter />
	</main>
{/key}
