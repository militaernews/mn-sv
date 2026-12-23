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

<span class={['person-mark', large && 'is-large']} data-tone={roleTone(role)} aria-hidden="true">
	{initials(name)}
</span>

<style>
	.person-mark {
		display: grid;
		flex: none;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 999px;
		background: color-mix(in oklab, var(--tone, var(--muted)) 16%, var(--card));
		font-size: 0.75rem;
		font-weight: 800;
		color: var(--tone-ink, var(--ink));
	}
	.is-large {
		width: 3.25rem;
		height: 3.25rem;
		font-size: 1.1rem;
	}
</style>
