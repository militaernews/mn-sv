<script lang="ts">
	/** Something that could not be loaded, and the way to ask for it again. */
	import IconCloudOff from '~icons/lucide/cloud-off';
	import IconRotateCw from '~icons/lucide/rotate-cw';
	import { m } from '#lib/paraglide/messages.js';

	let { text, busy = false, retry }: { text: string; busy?: boolean; retry: () => void } = $props();
</script>

<div
	role="alert"
	class="flex flex-wrap items-center gap-3 rounded-[1.125rem] border border-dashed border-line px-4 py-[0.85rem] text-muted"
>
	<IconCloudOff class="size-5 shrink-0" aria-hidden="true" />
	<p class="flex-[1_1_14rem] text-[0.9rem] text-ink">{text}</p>
	<button
		type="button"
		class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
		aria-busy={busy}
		disabled={busy}
		onclick={retry}
	>
		<IconRotateCw class={['size-4', busy && 'motion-safe:animate-spin']} aria-hidden="true" />
		{m.nmRetry()}
	</button>
</div>
