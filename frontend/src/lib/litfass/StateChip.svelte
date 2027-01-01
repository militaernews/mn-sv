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
	const TONE: Record<AdState, string> = {
		live: '[color:var(--good)] [background:color-mix(in_srgb,var(--good)_13%,transparent)]',
		scheduled: 'text-accent [background:color-mix(in_srgb,var(--accent)_13%,transparent)]',
		paused: 'text-muted [background:color-mix(in_srgb,var(--muted)_13%,transparent)]',
		ended: 'text-muted [background:color-mix(in_srgb,var(--muted)_13%,transparent)]',
		unfinished: '[color:var(--doubt)] [background:color-mix(in_srgb,var(--doubt)_13%,transparent)]'
	};
</script>

<span
	class={[
		`is-${state}`,
		'inline-flex items-center gap-[0.3rem] whitespace-nowrap rounded-full px-[0.6rem] py-[0.15rem] text-xs font-bold',
		TONE[state]
	]}
>
	<Icon class="size-3.5" aria-hidden="true" />{STATE_NAMES[state]()}
</span>
