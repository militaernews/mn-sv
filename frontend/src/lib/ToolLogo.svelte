<script lang="ts">
	/** A tool's logo mark: its catalogue icon in a soft, tinted tile. */
	import { PROJECTS } from '#lib/projects.js';

	interface Props {
		/** Project id from the catalogue, e.g. `converters` or `intel`. */
		id: string;
		size?: 'md' | 'lg';
	}

	let { id, size = 'lg' }: Props = $props();
	const project = $derived(PROJECTS.find((row) => row.id === id));
</script>

{#if project?.icon}
	<span
		class="tool-logo {size === 'lg' ? 'size-14 rounded-2xl' : 'size-10 rounded-xl'}"
		aria-hidden="true"
	>
		<project.icon class={size === 'lg' ? 'size-7' : 'size-5'} />
	</span>
{/if}

<style>
	.tool-logo {
		display: grid;
		place-items: center;
		color: var(--accent);
		background:
			radial-gradient(
				circle at 30% 25%,
				color-mix(in oklab, var(--accent) 24%, transparent),
				transparent 70%
			),
			var(--bg-2);
		box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--accent) 28%, transparent);
		animation: tool-logo-in 520ms cubic-bezier(0.2, 0.9, 0.25, 1.2) both;
	}
	@keyframes tool-logo-in {
		from {
			opacity: 0;
			transform: translateY(6px) scale(0.86) rotate(-6deg);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.tool-logo {
			animation: none;
		}
	}
</style>
