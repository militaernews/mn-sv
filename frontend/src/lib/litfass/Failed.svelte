<script lang="ts">
	/** Something that could not be loaded, and the way to ask for it again. */
	import IconCloudOff from '~icons/lucide/cloud-off';
	import IconRotateCw from '~icons/lucide/rotate-cw';
	import { m } from '#lib/paraglide/messages.js';

	let { text, busy = false, retry }: { text: string; busy?: boolean; retry: () => void } = $props();
</script>

<div role="alert">
	<IconCloudOff class="size-5 shrink-0" aria-hidden="true" />
	<p>{text}</p>
	<button type="button" class="mn-button" aria-busy={busy} disabled={busy} onclick={retry}>
		<IconRotateCw class={['size-4', busy && 'motion-safe:animate-spin']} aria-hidden="true" />
		{m.nmRetry()}
	</button>
</div>

<style>
	div {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		border: 1px dashed var(--line);
		border-radius: 1.125rem;
		padding: 0.85rem 1rem;
		color: var(--muted);
	}
	p {
		flex: 1 1 14rem;
		font-size: 0.9rem;
		color: var(--ink);
	}
</style>
