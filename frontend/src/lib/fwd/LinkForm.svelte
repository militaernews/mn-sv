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

<section
	class="rounded-[1.25rem] border border-line bg-card p-[1.1rem]"
	aria-labelledby="fwd-new-title"
>
	<h2 id="fwd-new-title" class="text-[1.15rem] font-extrabold text-strong">{m.fwdNew()}</h2>
	<form
		class="mt-3 grid grid-cols-[3fr_2fr_auto] items-start gap-3 max-[44rem]:grid-cols-[minmax(0,1fr)]"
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
		<button
			class="btn btn-primary mt-[1.55rem] h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 max-[44rem]:mt-1"
			aria-busy={busy}
		>
			<IconLink class="size-4" aria-hidden="true" />
			{twin ? m.fwdShortenAgain() : m.fwdShorten()}
		</button>
	</form>

	<div aria-live="polite">
		{#if twin}
			<p
				class="mt-[0.6rem] flex flex-wrap items-center gap-x-[0.6rem] gap-y-[0.4rem] text-[0.85rem] leading-[1.5] text-ink [overflow-wrap:anywhere]"
			>
				{m.fwdTwin()} <strong>{plainAddress(twin.short)}</strong>
				<button
					type="button"
					class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 min-h-9 relative px-3.5 text-[0.825rem] after:absolute after:inset-x-0 after:-inset-y-1.5"
					onclick={() => copy(twin)}
				>
					<IconCopy class="size-4" aria-hidden="true" />{m.fwdCopy()}
				</button>
			</p>
		{:else if created && !target}
			<div
				class="mt-[0.85rem] flex flex-wrap items-center gap-x-3 gap-y-[0.6rem] rounded-2xl bg-accent-soft px-[0.9rem] py-3 text-accent motion-safe:animate-[link-arrive_200ms_ease-out]"
				bind:this={result}
			>
				<IconCheck class="size-5 shrink-0" aria-hidden="true" />
				<p class="min-w-0 flex-[1_1_12rem] text-[0.85rem] text-ink [overflow-wrap:anywhere]">
					<strong class="block text-[1.05rem] text-strong">{plainAddress(created.short)}</strong>
					<span>{m.fwdLeadsTo({ address: plainAddress(created.target) })}</span>
				</p>
				<button
					type="button"
					class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					onclick={() => copy(created)}
				>
					<IconCopy class="size-4" aria-hidden="true" />{m.fwdCopy()}
				</button>
				{#if shareable}
					<button
						type="button"
						class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
						onclick={() => shareLink(created.short, created.title)}
					>
						<IconShare class="size-4" aria-hidden="true" />{m.fwdShare()}
					</button>
				{/if}
			</div>
		{:else}
			<p class="mt-[0.6rem] text-[0.85rem] leading-[1.5] text-muted [overflow-wrap:anywhere]">
				{address ? m.fwdLeadsTo({ address: plainAddress(address) }) : m.fwdFormHint()}
			</p>
		{/if}
	</div>
</section>

<style>
	@keyframes -global-link-arrive {
		from {
			opacity: 0;
			transform: translateY(0.3rem);
		}
	}
</style>
