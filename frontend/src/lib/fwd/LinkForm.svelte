<script lang="ts">
	/** Makes a short link. It says at once where an address leads and whether a link for it is
	 *  already there. */
	import { tick } from 'svelte';
	import { enhance } from '$app/forms';
	import IconCheck from '~icons/lucide/check';
	import IconCopy from '~icons/lucide/copy';
	import IconLink from '~icons/lucide/link';
	import IconShare from '~icons/lucide/share-2';
	import Field from '#lib/litfass/Field.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { canShare, shareLink } from '#lib/tool/clipboard.js';
	import { copyText } from '#lib/toast.svelte.js';
	import { defaultTitle, linkTo, normalizeTarget, plainAddress } from './links.js';
	import type { LinkAnswer, ShortLink } from './types.js';

	let {
		links,
		form,
		wordsOf
	}: {
		links?: readonly ShortLink[];
		form: LinkAnswer;
		wordsOf: (error: string) => string;
	} = $props();

	// What was typed comes back when the server refuses it, also without JavaScript.
	let target = $derived((form && 'target' in form && form.target) || '');
	let title = $derived((form && 'title' in form && form.title) || '');
	let left = $state(false);
	let busy = $state(false);
	let refused = $derived(form && 'target' in form && form.error ? wordsOf(form.error) : '');

	const address = $derived(normalizeTarget(target));
	const error = $derived(refused || (left && target.trim() && !address ? m.fwdInvalidUrl() : ''));
	const twin = $derived(address && links ? linkTo(links, address) : undefined);
	const created = $derived(form && 'created' in form ? form.created : undefined);

	let shareable = $state(false);
	$effect(() => {
		shareable = canShare();
	});
	let result = $state<HTMLElement>();
	const copy = (link: ShortLink) => copyText(link.short, m.fwdCopied(), m.toastCopyFailed());
</script>

<section aria-labelledby="fwd-new-title">
	<h2 id="fwd-new-title">{m.fwdNew()}</h2>
	<form
		method="POST"
		action="?/create"
		use:enhance={() => {
			busy = true;
			return async ({ result: answer, update }) => {
				await update({ reset: false });
				busy = false;
				if (answer.type !== 'success') return;
				target = title = '';
				left = false;
				await tick();
				result?.querySelector('button')?.focus();
			};
		}}
	>
		<Field id="fwd-target" label={m.fwdTarget()} {error}>
			{#snippet children(attributes)}
				<input
					{...attributes}
					name="target"
					type="text"
					inputmode="url"
					autocomplete="off"
					autocapitalize="off"
					spellcheck="false"
					required
					placeholder="https://…"
					bind:value={target}
					oninput={() => (refused = '')}
					onblur={() => (left = true)}
				/>
			{/snippet}
		</Field>
		<Field id="fwd-title" label="{m.fwdTitleField()} ({m.fwdOptional()})">
			{#snippet children(attributes)}
				<input
					{...attributes}
					name="title"
					maxlength="200"
					autocomplete="off"
					placeholder={address ? defaultTitle(address) : m.fwdTitlePlaceholder()}
					bind:value={title}
				/>
			{/snippet}
		</Field>
		<button class="lf-button is-main" aria-busy={busy}>
			<IconLink class="size-4" aria-hidden="true" />
			{twin ? m.fwdShortenAgain() : m.fwdShorten()}
		</button>
	</form>

	<div aria-live="polite">
		{#if twin}
			<p class="twin">
				{m.fwdTwin()} <strong>{plainAddress(twin.short)}</strong>
				<button type="button" class="lf-button is-small" onclick={() => copy(twin)}>
					<IconCopy class="size-4" aria-hidden="true" />{m.fwdCopy()}
				</button>
			</p>
		{:else if created && !target}
			<div class="done" bind:this={result}>
				<IconCheck class="size-5 shrink-0" aria-hidden="true" />
				<p>
					<strong>{plainAddress(created.short)}</strong>
					<span>{m.fwdLeadsTo({ address: plainAddress(created.target) })}</span>
				</p>
				<button type="button" class="lf-button is-main" onclick={() => copy(created)}>
					<IconCopy class="size-4" aria-hidden="true" />{m.fwdCopy()}
				</button>
				{#if shareable}
					<button
						type="button"
						class="lf-button"
						onclick={() => shareLink(created.short, created.title)}
					>
						<IconShare class="size-4" aria-hidden="true" />{m.fwdShare()}
					</button>
				{/if}
			</div>
		{:else}
			<p class="hint">
				{address ? m.fwdLeadsTo({ address: plainAddress(address) }) : m.fwdFormHint()}
			</p>
		{/if}
	</div>
</section>

<style>
	section {
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		padding: 1.1rem;
	}
	h2 {
		font-size: 1.15rem;
		font-weight: 800;
		color: var(--strong);
	}
	form {
		display: grid;
		grid-template-columns: 3fr 2fr auto;
		align-items: start;
		gap: 0.75rem;
		margin-top: 0.75rem;
	}
	/* In line with the fields, whose labels stand above them. */
	form .lf-button {
		margin-top: 1.55rem;
	}
	.hint,
	.twin {
		margin-top: 0.6rem;
		font-size: 0.85rem;
		line-height: 1.5;
		color: var(--muted);
		overflow-wrap: anywhere;
	}
	.twin {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem 0.6rem;
		color: var(--ink);
	}
	.done {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem 0.75rem;
		margin-top: 0.85rem;
		border-radius: 1rem;
		background: var(--accent-soft);
		padding: 0.75rem 0.9rem;
		color: var(--accent);
	}
	.done p {
		min-width: 0;
		flex: 1 1 12rem;
		font-size: 0.85rem;
		color: var(--ink);
		overflow-wrap: anywhere;
	}
	.done strong {
		display: block;
		font-size: 1.05rem;
		color: var(--strong);
	}
	@media (max-width: 44rem) {
		form {
			grid-template-columns: minmax(0, 1fr);
		}
		form .lf-button {
			margin-top: 0.25rem;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.done {
			animation: arrive 200ms ease-out;
		}
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(0.3rem);
		}
	}
</style>
