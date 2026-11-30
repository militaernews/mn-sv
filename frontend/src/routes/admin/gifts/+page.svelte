<script lang="ts">
	import { enhance } from '$app/forms';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import IconGift from '~icons/lucide/gift';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { SITE_URL } from '#lib/site.js';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	let created = $state<string | null>(null);
	let copied = $state(false);
	const kinds = ['pro', 'max', 'reset'] as const;

	$effect(() => {
		if (form?.success && form.code) {
			created = form.code;
			copied = false;
		}
	});

	const redeemUrl = $derived(created ? `${SITE_URL}/gift/${created}` : '');

	async function copyUrl() {
		try {
			await navigator.clipboard.writeText(redeemUrl);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {
			copied = false;
		}
	}
</script>

{#key localeState.value}
	<SeoHead
		title="Gift codes · MilitärNews"
		description="Create redeemable pass gift codes."
		path="/admin/gifts"
	/>

	<main class="mx-auto max-w-3xl px-4 py-12 sm:px-6">
		<h1
			class="flex items-center gap-3 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl"
		>
			<IconGift class="size-8 text-[var(--accent)]" aria-hidden="true" />
			Gift codes
		</h1>
		<p class="mt-2 text-sm text-[var(--muted)]">
			Create a code that unlocks a Pro or Max pass, or resets someone's daily usage.
		</p>

		{#if created}
			<section
				class="about-rise mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm"
			>
				<h2 class="text-lg font-extrabold text-[var(--strong)]">Code created</h2>
				<p class="mt-3 font-mono text-sm font-bold break-all text-[var(--accent)] select-all">
					{created}
				</p>
				<p class="mt-1 text-xs break-all text-[var(--muted)]">{redeemUrl}</p>
				<button type="button" class="btn mt-3 rounded-full btn-outline btn-sm" onclick={copyUrl}>
					{#if copied}<IconCheck class="size-4" aria-hidden="true" />{:else}<IconCopy
							class="size-4"
							aria-hidden="true"
						/>{/if}
					{copied ? 'Copied' : 'Copy link'}
				</button>
			</section>
		{/if}

		<div class="mt-6 grid gap-4 sm:grid-cols-2">
			<section class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
				<h2 class="text-lg font-extrabold text-[var(--strong)]">Generate a code</h2>
				<form method="POST" action="?/generate" use:enhance class="mt-4 space-y-4">
					<label class="block">
						<span class="text-xs font-bold text-[var(--muted)]">Pass type</span>
						<select
							name="kind"
							class="select mt-1 w-full rounded-xl border-[var(--line)] bg-[var(--bg-2)]"
						>
							<option value="pro">Pro · 30 days</option>
							<option value="max">Max · 30 days</option>
							<option value="reset">Usage reset</option>
						</select>
					</label>
					<label class="block">
						<span class="text-xs font-bold text-[var(--muted)]">Valid for (days)</span>
						<input
							name="days"
							type="number"
							min="1"
							max="90"
							value="30"
							class="input mt-1 w-full rounded-xl border-[var(--line)] bg-[var(--bg-2)]"
						/>
					</label>
					<button type="submit" class="btn w-full rounded-full btn-primary">Generate</button>
				</form>
			</section>

			<section class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
				<h2 class="text-lg font-extrabold text-[var(--strong)]">Use a custom code</h2>
				<form method="POST" action="?/create" use:enhance class="mt-4 space-y-4">
					<label class="block">
						<span class="text-xs font-bold text-[var(--muted)]">Code</span>
						<input
							name="code"
							type="text"
							required
							minlength="4"
							maxlength="64"
							placeholder="SUMMER-2026"
							class="input mt-1 w-full rounded-xl border-[var(--line)] bg-[var(--bg-2)]"
						/>
					</label>
					<label class="block">
						<span class="text-xs font-bold text-[var(--muted)]">Pass type</span>
						<select
							name="kind"
							class="select mt-1 w-full rounded-xl border-[var(--line)] bg-[var(--bg-2)]"
						>
							{#each kinds as kind}
								<option value={kind}>{kind.toUpperCase()}</option>
							{/each}
						</select>
					</label>
					<label class="block">
						<span class="text-xs font-bold text-[var(--muted)]">Valid for (days)</span>
						<input
							name="days"
							type="number"
							min="1"
							max="90"
							value="30"
							class="input mt-1 w-full rounded-xl border-[var(--line)] bg-[var(--bg-2)]"
						/>
					</label>
					<button type="submit" class="btn w-full rounded-full btn-primary">Create</button>
				</form>
			</section>
		</div>

		{#if form?.message}
			<p class="mt-4 text-sm text-red-500">{form.message}</p>
		{/if}

		<SiteFooter />
	</main>
{/key}
