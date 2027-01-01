<script lang="ts">
	import IconCircleCheck from '~icons/lucide/circle-check';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import CopyButton from './CopyButton.svelte';
	import { t } from './i18n.js';
	import type { AdminActionResult } from './section.js';

	/** The outcome of the last form action, announced to screen readers. */
	let { result }: { result: AdminActionResult | null | undefined } = $props();
</script>

<div
	role={result?.message && !result.ok ? 'alert' : 'status'}
	aria-live={result?.message && !result.ok ? 'assertive' : 'polite'}
>
	{#if result?.message}
		<p
			class="mt-3 flex items-start gap-2 rounded-xl border border-[color-mix(in_srgb,var(--tone)_45%,transparent)] bg-[color-mix(in_srgb,var(--tone)_10%,var(--card))] px-3.5 py-3 text-sm text-ink"
			data-tone={result.ok ? 'ok' : 'bad'}
		>
			{#if result.ok}
				<IconCircleCheck class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
			{:else}
				<IconCircleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
			{/if}
			<span class="min-w-0">
				{t(result.message)}
				{#if result.value}
					<code class="ml-1 break-all">{result.value}</code>
					{#if /^https?:/.test(result.value)}
						<CopyButton text={result.value} label={t(result.message).replace(/:$/, '')} />
					{/if}
				{/if}
			</span>
		</p>
	{/if}
</div>
