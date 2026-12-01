<script lang="ts">
	import IconCircleCheck from '~icons/lucide/circle-check';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import { t } from './i18n.js';
	import type { AdminActionResult } from './section.js';

	/** The outcome of the last form action, announced to screen readers. */
	let { result }: { result: AdminActionResult | null | undefined } = $props();
</script>

<div aria-live="polite" role="status">
	{#if result?.message}
		<p class="admin-notice" data-tone={result.ok ? 'ok' : 'bad'}>
			{#if result.ok}
				<IconCircleCheck class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
			{:else}
				<IconCircleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
			{/if}
			<span class="min-w-0">
				{t(result.message)}
				{#if result.value}<code class="ml-1 break-all">{result.value}</code>{/if}
			</span>
		</p>
	{/if}
</div>
