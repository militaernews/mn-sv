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

<section class="capture" aria-labelledby="osint-capture-title">
	<h2 id="osint-capture-title">{m.osintCapture()}</h2>
	<p class="hint">{m.osintCaptureHint()}</p>

	<form
		class="url"
		onsubmit={(event) => {
			event.preventDefault();
			void capture();
		}}
	>
		<input
			type="url"
			bind:value={url}
			placeholder="https://example.org/page"
			aria-label={m.osintCaptureUrl()}
		/>
		<button type="submit" disabled={busy || !url.trim()}>
			<IconGlobe />
			{busy ? m.osintCaptureBusy() : m.osintCaptureGo()}
		</button>
	</form>

	{#if error}
		<div class="error" role="alert">
			<p>{errorText(error)}</p>
			{#if needsPass}
				<a href="/pricing">{m.osintCapturePass()}</a>
			{/if}
		</div>
	{/if}

	{#if page}
		<div class="result-head">
			<div>
				<h3>{page.title || page.finalUrl}</h3>
				<a href={page.finalUrl} target="_blank" rel="noopener noreferrer">{page.finalUrl}</a>
			</div>
			<div class="chips">
				<span>HTTP {page.status}</span>
				<span>{bytes(page.bytes)}</span>
				<span>{page.elapsedMs} ms</span>
				{#if page.truncated}<span class="warn">{m.osintCaptureTruncated()}</span>{/if}
			</div>
		</div>

		<div class="tabs" role="tablist" aria-label={m.osintCaptureTabs()}>
			{#each tabs as name}
				<button
					type="button"
					role="tab"
					aria-selected={tab === name}
					class={['tab', tab === name && 'active']}
					onclick={() => (tab = name)}
				>
					{tabLabel(name)}
				</button>
			{/each}
		</div>

		<!-- svelte-ignore a11y_no_noninteractive_tabindex -- long capture text scrolls here -->
		<div class="view" tabindex="0" role="region" aria-label={tabLabel(tab)}>
			{#if tab === 'text'}
				<pre class="text">{page.text.join('\n') || m.osintCaptureEmpty()}</pre>
			{:else if tab === 'meta'}
				{#if Object.keys(page.meta).length}
					<dl>
						{#each Object.entries(page.meta) as [key, value]}
							<dt>{key}</dt>
							<dd>{value}</dd>
						{/each}
					</dl>
				{:else}
					<p class="none">{m.osintCaptureEmpty()}</p>
				{/if}
			{:else if tab === 'links'}
				<ul class="urls">
					{#each page.links as link}
						<li><a href={link} target="_blank" rel="noopener noreferrer">{link}</a></li>
					{:else}
						<li class="none">{m.osintCaptureEmpty()}</li>
					{/each}
				</ul>
			{:else if tab === 'images'}
				<ul class="urls">
					{#each page.images as image}
						<li><a href={image} target="_blank" rel="noopener noreferrer">{image}</a></li>
					{:else}
						<li class="none">{m.osintCaptureEmpty()}</li>
					{/each}
				</ul>
			{:else}
				<pre class="text">{page.html}</pre>
			{/if}
		</div>

		<AdmiraltyPicker value={grade} onchange={(value) => (grade = value)} />
		<div class="actions">
			<button type="button" class="primary" onclick={seal}
				><IconSeal /> {m.osintCaptureSeal()}</button
			>
			<button type="button" class="quiet" onclick={mine}
				><IconSparkles /> {m.osintCaptureMine()}</button
			>
		</div>
		<FindingList {findings} onadd={addFinding} onaddAll={addAll} empty="" />
	{/if}
</section>

<style>
	.capture {
		grid-template-columns: minmax(0, 1fr);
		display: grid;
		gap: 0.6rem;
		align-content: start;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.8rem;
		min-width: 0;
	}
	h2 {
		margin: 0;
		color: var(--strong);
		font-size: 0.95rem;
		font-weight: 800;
	}
	h3 {
		margin: 0;
		overflow-wrap: anywhere;
		color: var(--strong);
		font-size: 0.85rem;
		font-weight: 800;
	}
	.hint {
		margin: 0;
		color: var(--muted);
		font-size: 0.75rem;
		line-height: 1.4;
	}
	.url {
		display: flex;
		gap: 0.3rem;
	}
	.url input {
		flex: 1;
		min-width: 0;
		min-height: 2.2rem;
		border: 1px solid var(--line);
		border-radius: 0.55rem;
		background: var(--bg);
		padding: 0 0.55rem;
		color: var(--ink);
		font-size: 0.8rem;
	}
	.url input:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.url button {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		min-height: 2.2rem;
		border-radius: 999px;
		background: var(--accent);
		padding: 0 0.8rem;
		color: var(--accent-ink);
		font-size: 0.75rem;
		font-weight: 800;
	}
	.url button:disabled {
		opacity: 0.45;
	}
	.error {
		display: grid;
		gap: 0.3rem;
		border: 1px solid color-mix(in srgb, var(--osint-bad) 40%, var(--line));
		border-radius: 0.7rem;
		background: color-mix(in srgb, var(--osint-bad) 8%, transparent);
		padding: 0.5rem 0.6rem;
		color: var(--osint-bad);
		font-size: 0.75rem;
		font-weight: 600;
	}
	.error p {
		margin: 0;
	}
	.error a {
		font-weight: 800;
		text-decoration: underline;
	}
	.result-head {
		display: grid;
		gap: 0.3rem;
		border-top: 1px solid var(--line);
		padding-top: 0.55rem;
	}
	.result-head a {
		overflow-wrap: anywhere;
		color: var(--accent);
		font-size: 0.75rem;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 700;
	}
	.chips span {
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0.02rem 0.4rem;
	}
	.chips .warn {
		border-color: var(--color-warning);
		color: var(--color-warning);
	}
	.tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem;
	}
	.tabs button {
		min-height: 1.9rem;
		border-radius: 0.55rem;
		padding: 0 0.55rem;
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 700;
	}
	.tabs button:hover {
		color: var(--strong);
	}
	.tabs button.active {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.view {
		max-height: 24rem;
		overflow: auto;
		overscroll-behavior: contain;
		border: 1px solid var(--line);
		border-radius: 0.6rem;
		background: var(--bg-2);
		padding: 0.5rem;
	}
	.view:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	pre.text {
		margin: 0;
		color: var(--ink);
		font-size: 0.75rem;
		line-height: 1.45;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	dl {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.2rem 0.5rem;
		margin: 0;
		font-size: 0.75rem;
	}
	dt {
		color: var(--muted);
		font-weight: 800;
	}
	dd {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.urls {
		display: grid;
		gap: 0.2rem;
		font-size: 0.75rem;
	}
	.urls a {
		overflow-wrap: anywhere;
		color: var(--accent);
	}
	.none {
		margin: 0;
		color: var(--muted);
		font-size: 0.75rem;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}
	.primary,
	.quiet {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		min-height: 2.1rem;
		border-radius: 999px;
		padding: 0 0.8rem;
		font-size: 0.75rem;
		font-weight: 800;
	}
	.primary {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.quiet {
		border: 1px solid var(--line);
		color: var(--muted);
	}
	.quiet:hover {
		color: var(--accent);
		border-color: var(--accent);
	}
</style>
