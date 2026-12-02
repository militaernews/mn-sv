<script lang="ts">
	/** Marks an official account: a government, ministry, armed forces unit or
	 * public office holder. Set by the editors or suggested automatically. */
	import IconBadgeCheck from '~icons/lucide/badge-check';
	import { m } from '#lib/paraglide/messages.js';

	interface Props {
		/** True when the mark is the automated suggestion, not the editors' decision. */
		automated?: boolean;
		size?: 'xs' | 'sm';
	}

	let { automated = false, size = 'sm' }: Props = $props();
	const title = $derived(
		automated ? `${m.nmOfficialHint()} ${m.nmOfficialAutomated()}` : m.nmOfficialHint()
	);
</script>

<span
	class="badge shrink-0 gap-1 badge-soft badge-info {size === 'xs' ? 'badge-xs' : 'badge-sm'}"
	{title}
>
	<IconBadgeCheck class={size === 'xs' ? 'size-3' : 'size-3.5'} aria-hidden="true" />
	{m.nmOfficial()}
	<span class="sr-only">{title}</span>
</span>
