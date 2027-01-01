<script lang="ts">
	/** The link of a gift code, ready to hand on. */
	import IconCheck from '~icons/lucide/check';
	import IconCopy from '~icons/lucide/copy';
	import IconSend from '~icons/lucide/send';
	import { botGiftLink } from '#lib/gift.js';
	import { m } from '#lib/paraglide/messages.js';
	import { copyText } from '#lib/toast.svelte.js';

	let { code, url }: { code: string; url: string } = $props();

	let copied = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;
	async function copy() {
		copied = await copyText(url, m.adminCopied(), m.toastCopyFailed());
		clearTimeout(timer);
		timer = setTimeout(() => (copied = false), 1600);
	}

	/** Inside Telegram the bot knows who opens the gift; a long code only fits the page. */
	const share = $derived(
		`https://t.me/share/url?${new URLSearchParams({
			url: botGiftLink(code) ?? url,
			text: m.adminGiftShareText()
		})}`
	);
</script>

<div class="mt-1.5 flex flex-wrap gap-2">
	<code class="basis-full text-xs [overflow-wrap:anywhere] text-muted">{url}</code>
	<button
		type="button"
		class="btn h-auto min-h-11 max-w-full whitespace-normal rounded-full border-line bg-card px-4 text-start text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 [&_svg]:flex-none"
		onclick={copy}
	>
		{#if copied}
			<IconCheck class="size-4" aria-hidden="true" />{m.adminCopied()}
		{:else}
			<IconCopy class="size-4" aria-hidden="true" />{m.adminCopyLink()}
		{/if}
	</button>
	<a
		class="btn h-auto min-h-11 max-w-full whitespace-normal rounded-full border-line bg-card px-4 text-start text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 [&_svg]:flex-none"
		href={share}
		target="_blank"
		rel="noreferrer"
	>
		<IconSend class="size-4" aria-hidden="true" />{m.adminInviteShare()}
	</a>
</div>
