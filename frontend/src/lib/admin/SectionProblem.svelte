<script lang="ts">
	/** A part of a page that could not be read: why, what helps and a way to try again. */
	import { refreshAll } from '$app/navigation';
	import IconRefreshCw from '~icons/lucide/refresh-cw';
	import IconTriangleAlert from '~icons/lucide/triangle-alert';
	import { m } from '#lib/paraglide/messages.js';
	import { failureCause, type FailureCause } from './failure.js';

	let {
		error,
		name
	}: {
		/** The technical reason, free of secrets. */
		error: string;
		/** Which part, where the heading does not say it. */
		name?: string;
	} = $props();

	const TEXTS: Record<FailureCause, () => string> = {
		address: m.adminHealthNoApiUrl,
		refused: m.adminFailRefused,
		missing: m.adminFailMissing,
		busy: m.adminFailBusy,
		broken: m.adminFailBroken,
		silent: m.adminFailSilent,
		unknown: m.adminFailUnknown
	};

	let busy = $state(false);
	async function retry() {
		if (busy) return;
		busy = true;
		try {
			await refreshAll();
		} finally {
			busy = false;
		}
	}
</script>

<div class="admin-unavailable" data-tone="warn" role="status">
	<IconTriangleAlert class="mt-0.5 size-4 shrink-0 text-[var(--tone)]" aria-hidden="true" />
	<div class="min-w-0">
		<strong class="block text-[var(--strong)]">
			{#if name}{name}:{/if}
			{m.adminSectionUnavailable()}
		</strong>
		<p class="mt-1 text-pretty">{TEXTS[failureCause(error)]()}</p>
		<code class="mt-1.5 block text-xs break-all text-[var(--muted)]">{error}</code>
		<button type="button" class="admin-button-quiet mt-3" onclick={retry} aria-disabled={busy}>
			<IconRefreshCw
				class={['size-4', busy && 'animate-spin motion-reduce:animate-none']}
				aria-hidden="true"
			/>
			{m.nmRetry()}
		</button>
	</div>
</div>
