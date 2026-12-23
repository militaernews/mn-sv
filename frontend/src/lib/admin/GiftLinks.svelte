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

<div class="links">
	<code>{url}</code>
	<button type="button" class="admin-button-quiet" onclick={copy}>
		{#if copied}
			<IconCheck class="size-4" aria-hidden="true" />{m.adminCopied()}
		{:else}
			<IconCopy class="size-4" aria-hidden="true" />{m.adminCopyLink()}
		{/if}
	</button>
	<a class="admin-button-quiet" href={share} target="_blank" rel="noreferrer">
		<IconSend class="size-4" aria-hidden="true" />{m.adminInviteShare()}
	</a>
</div>

<style>
	.links {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.375rem;
	}
	/* Beside the stub of the voucher a long text takes two lines. */
	.links .admin-button-quiet {
		max-width: 100%;
		text-align: start;
		white-space: normal;
	}
	.links :global(svg) {
		flex: none;
	}
	code {
		flex: 1 1 100%;
		font-size: 0.75rem;
		overflow-wrap: anywhere;
		color: var(--muted);
	}
</style>
