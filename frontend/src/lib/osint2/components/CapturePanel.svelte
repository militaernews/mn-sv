<script lang="ts">
	/** The capture browser: one public page fetched by the server, read here,
	 *  then kept as evidence or mined for entities. Nothing is stored until
	 *  the analyst says so. */
	import { m } from '#lib/paraglide/messages.js';
	import { toasts } from '#lib/toast.svelte.js';
	import IconGlobe from '~icons/lucide/globe';
	import IconSeal from '~icons/lucide/stamp';
	import IconSparkles from '~icons/lucide/sparkles';
	import { CaptureRequestError, captureUrl } from '../capture.js';
	import { osint } from '../state.svelte.js';
	import { extractFindings } from '../transforms.js';
	import type { AdmiraltyGrade, CapturePage, Finding } from '../types.js';
	import { msg } from '../wording.js';
	import AdmiraltyPicker from './AdmiraltyPicker.svelte';
	import FindingList from './FindingList.svelte';

	let url = $state('');
	let busy = $state(false);
	let page = $state<CapturePage | null>(null);
	let error = $state<string | null>(null);
	let tab = $state<'text' | 'meta' | 'links' | 'images' | 'html'>('text');
	let grade = $state<AdmiraltyGrade | null>(null);
	let findings = $state<Finding[]>([]);

	const tabs = ['text', 'meta', 'links', 'images', 'html'] as const;
	const tabLabel = (name: (typeof tabs)[number]) =>
		msg(`osintCaptureTab${name[0].toUpperCase()}${name.slice(1)}`);

	function errorText(code: string): string {
		switch (code) {
			case 'missing-url':
			case 'invalid-url':
				return m.osintCaptureInvalid();
			case 'blocked-private-address':
			case 'blocked-internal-name':
			case 'blocked-unresolved':
				return m.osintCaptureBlocked();
			case 'timeout':
				return m.osintCaptureTimeout();
			case 'unreachable':
				return m.osintCaptureUnreachable();
			case 'too-many-redirects':
				return m.osintCaptureRedirects();
			case 'unsupported-type':
				return m.osintCaptureNotText();
			case 'rate-limited':
				return m.osintCaptureRateLimited();
			case 'offline':
				return m.osintCaptureOffline();
			case 'http-401':
			case 'http-403':
				return m.osintCaptureSignIn();
			default:
				return m.osintCaptureFailed();
		}
	}

	const needsPass = $derived(error === 'http-401' || error === 'http-403');

	async function capture() {
		if (!url.trim() || busy) return;
		busy = true;
		error = null;
		findings = [];
		try {
			page = await captureUrl(url.trim());
			tab = 'text';
		} catch (cause) {
			page = null;
			error = cause instanceof CaptureRequestError ? cause.code : 'capture-failed';
		} finally {
			busy = false;
		}
	}

	async function seal() {
		if (!page) return;
		await osint.recordCapture(page.title || page.finalUrl, page.finalUrl, page, grade);
		toasts.show(m.osintCaptureSealed());
	}

	function mine() {
		if (!page) return;
		findings = extractFindings(page.text.join('\n'), { origin: 'capture', factor: 0.9 });
	}

	async function addFinding(finding: Finding) {
		await osint.addFindings([finding]);
		findings = findings.filter((item) => item.key !== finding.key);
	}

	async function addAll() {
		if (!findings.length) return;
		const count = await osint.addFindings(findings);
		toasts.show(m.osintFindingsAdded({ count }));
		findings = [];
	}

	const bytes = (value: number) =>
		value > 1_000_000 ? `${(value / 1_000_000).toFixed(1)} MB` : `${Math.round(value / 1000)} kB`;
</script>

<section
	class="capture grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-[0.6rem] rounded-2xl border border-line bg-card p-[0.8rem]"
	aria-labelledby="osint-capture-title"
>
	<h2 id="osint-capture-title" class="m-0 text-[0.95rem] font-extrabold text-strong">
		{m.osintCapture()}
	</h2>
	<p class="hint m-0 text-xs leading-[1.4] text-muted">{m.osintCaptureHint()}</p>

	<form
		class="url flex gap-[0.3rem]"
		onsubmit={(event) => {
			event.preventDefault();
			void capture();
		}}
	>
		<input
			type="url"
			class="min-h-[2.2rem] min-w-0 flex-1 rounded-[0.55rem] border border-line bg-page px-[0.55rem] text-[0.8rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
			bind:value={url}
			placeholder="https://example.org/page"
			aria-label={m.osintCaptureUrl()}
		/>
		<button
			type="submit"
			class="inline-flex min-h-[2.2rem] items-center gap-1 rounded-full bg-accent px-[0.8rem] text-xs font-extrabold text-accent-ink disabled:opacity-45"
			disabled={busy || !url.trim()}
		>
			<IconGlobe />
			{busy ? m.osintCaptureBusy() : m.osintCaptureGo()}
		</button>
	</form>

	{#if error}
		<div
			class="error grid gap-[0.3rem] rounded-[0.7rem] border border-[color-mix(in_srgb,var(--osint-bad)_40%,var(--line))] bg-[color-mix(in_srgb,var(--osint-bad)_8%,transparent)] px-[0.6rem] py-2 text-xs font-semibold text-[var(--osint-bad)]"
			role="alert"
		>
			<p class="m-0">{errorText(error)}</p>
			{#if needsPass}
				<a class="font-extrabold underline" href="/pricing">{m.osintCapturePass()}</a>
			{/if}
		</div>
	{/if}

	{#if page}
		<div class="result-head grid gap-[0.3rem] border-t border-line pt-[0.55rem]">
			<div>
				<h3 class="m-0 text-[0.85rem] font-extrabold text-strong [overflow-wrap:anywhere]">
					{page.title || page.finalUrl}
				</h3>
				<a
					class="text-xs text-accent [overflow-wrap:anywhere]"
					href={page.finalUrl}
					target="_blank"
					rel="noopener noreferrer">{page.finalUrl}</a
				>
			</div>
			<div class="chips flex flex-wrap gap-1 text-xs font-bold text-muted">
				<span class="rounded-full border border-line px-[0.4rem] py-[0.02rem]"
					>HTTP {page.status}</span
				>
				<span class="rounded-full border border-line px-[0.4rem] py-[0.02rem]"
					>{bytes(page.bytes)}</span
				>
				<span class="rounded-full border border-line px-[0.4rem] py-[0.02rem]"
					>{page.elapsedMs} ms</span
				>
				{#if page.truncated}<span
						class="warn rounded-full border border-[var(--color-warning)] px-[0.4rem] py-[0.02rem] text-[var(--color-warning)]"
						>{m.osintCaptureTruncated()}</span
					>{/if}
			</div>
		</div>

		<div class="tabs flex flex-wrap gap-[0.2rem]" role="tablist" aria-label={m.osintCaptureTabs()}>
			{#each tabs as name}
				<button
					type="button"
					role="tab"
					aria-selected={tab === name}
					class={[
						'capture-tab min-h-[1.9rem] rounded-[0.55rem] px-[0.55rem] text-xs font-bold',
						tab === name ? 'active bg-accent-soft text-accent' : 'text-muted hover:text-strong'
					]}
					onclick={() => (tab = name)}
				>
					{tabLabel(name)}
				</button>
			{/each}
		</div>

		<!-- svelte-ignore a11y_no_noninteractive_tabindex -- long capture text scrolls here -->
		<div
			class="view max-h-96 overflow-auto overscroll-contain rounded-[0.6rem] border border-line bg-page-2 p-2 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
			tabindex="0"
			role="region"
			aria-label={tabLabel(tab)}
		>
			{#if tab === 'text'}
				<pre
					class="text m-0 text-xs leading-[1.45] whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">{page.text.join(
						'\n'
					) || m.osintCaptureEmpty()}</pre>
			{:else if tab === 'meta'}
				{#if Object.keys(page.meta).length}
					<dl class="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-[0.2rem] text-xs">
						{#each Object.entries(page.meta) as [key, value]}
							<dt class="font-extrabold text-muted">{key}</dt>
							<dd class="m-0 [overflow-wrap:anywhere]">{value}</dd>
						{/each}
					</dl>
				{:else}
					<p class="none m-0 text-xs text-muted">{m.osintCaptureEmpty()}</p>
				{/if}
			{:else if tab === 'links'}
				<ul class="urls grid gap-[0.2rem] text-xs">
					{#each page.links as link}
						<li>
							<a
								class="text-accent [overflow-wrap:anywhere]"
								href={link}
								target="_blank"
								rel="noopener noreferrer">{link}</a
							>
						</li>
					{:else}
						<li class="none m-0 text-xs text-muted">{m.osintCaptureEmpty()}</li>
					{/each}
				</ul>
			{:else if tab === 'images'}
				<ul class="urls grid gap-[0.2rem] text-xs">
					{#each page.images as image}
						<li>
							<a
								class="text-accent [overflow-wrap:anywhere]"
								href={image}
								target="_blank"
								rel="noopener noreferrer">{image}</a
							>
						</li>
					{:else}
						<li class="none m-0 text-xs text-muted">{m.osintCaptureEmpty()}</li>
					{/each}
				</ul>
			{:else}
				<pre
					class="text m-0 text-xs leading-[1.45] whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">{page.html}</pre>
			{/if}
		</div>

		<AdmiraltyPicker value={grade} onchange={(value) => (grade = value)} />
		<div class="actions flex flex-wrap gap-[0.35rem]">
			<button
				type="button"
				class="primary inline-flex min-h-[2.1rem] items-center gap-1 rounded-full bg-accent px-[0.8rem] text-xs font-extrabold text-accent-ink"
				onclick={seal}><IconSeal /> {m.osintCaptureSeal()}</button
			>
			<button
				type="button"
				class="quiet inline-flex min-h-[2.1rem] items-center gap-1 rounded-full border border-line px-[0.8rem] text-xs font-extrabold text-muted hover:border-accent hover:text-accent"
				onclick={mine}><IconSparkles /> {m.osintCaptureMine()}</button
			>
		</div>
		<FindingList {findings} onadd={addFinding} onaddAll={addAll} empty="" />
	{/if}
</section>
