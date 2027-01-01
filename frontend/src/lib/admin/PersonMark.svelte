<script lang="ts">
	/** The round picture of a person without a photo: initials in the tone of their role. */
	import { initials } from './people.js';
	import { roleTone } from './roles.js';

	let {
		name,
		role,
		large = false
	}: { name: string; role?: string | null; large?: boolean } = $props();
</script>

<span
	class={[
		'grid flex-none place-items-center rounded-full bg-[color-mix(in_oklab,var(--tone,var(--muted))_16%,var(--card))] font-extrabold text-[var(--tone-ink,var(--ink))]',
		large ? 'size-[3.25rem] text-[1.1rem]' : 'size-9 text-xs'
	]}
	data-tone={roleTone(role)}
	aria-hidden="true"
>
	{initials(name)}
</span>
