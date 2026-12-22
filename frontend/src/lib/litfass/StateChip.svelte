<script lang="ts">
	/** Whether an advert is shown right now, and if not, why. */
	import IconCalendarClock from '~icons/lucide/calendar-clock';
	import IconCircleSlash from '~icons/lucide/circle-slash';
	import IconFlag from '~icons/lucide/flag';
	import IconPencilLine from '~icons/lucide/pencil-line';
	import IconRadio from '~icons/lucide/radio';
	import type { AdState } from './adList.js';
	import { STATE_NAMES } from './names.js';

	let { state }: { state: AdState } = $props();

	const ICONS = {
		live: IconRadio,
		scheduled: IconCalendarClock,
		paused: IconCircleSlash,
		ended: IconFlag,
		unfinished: IconPencilLine
	} satisfies Record<AdState, object>;
	const Icon = $derived(ICONS[state]);
</script>

<span class="is-{state}">
	<Icon class="size-3.5" aria-hidden="true" />{STATE_NAMES[state]()}
</span>

<style>
	span {
		--tone: var(--muted);
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		border-radius: 999px;
		background: color-mix(in srgb, var(--tone) 13%, transparent);
		padding: 0.15rem 0.6rem;
		font-size: 0.75rem;
		font-weight: 700;
		white-space: nowrap;
		color: var(--tone);
	}
	.is-live {
		--tone: var(--good);
	}
	.is-scheduled {
		--tone: var(--accent);
	}
	.is-unfinished {
		--tone: var(--doubt);
	}
</style>
