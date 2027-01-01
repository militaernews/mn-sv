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

	const tile =
		'grid place-items-center overflow-hidden text-accent motion-safe:animate-[tool-logo-in_520ms_cubic-bezier(0.2,0.9,0.25,1.2)_both]';
	const tint =
		'bg-page-2 bg-[radial-gradient(circle_at_30%_25%,color-mix(in_oklab,var(--accent)_24%,transparent),transparent_70%)] shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--accent)_28%,transparent)]';
</script>

{#if project?.image || project?.icon}
	<span
		class={[
			tile,
			size === 'lg' ? 'size-14 rounded-2xl' : 'size-10 rounded-xl',
			project.image ? 'bg-none shadow-none' : tint
		]}
		aria-hidden="true"
	>
		{#if project.image}
			<img
				src={project.image}
				alt=""
				class="size-full rounded-[inherit] object-cover"
				loading="lazy"
				decoding="async"
			/>
		{:else if project.icon}
			<project.icon class={size === 'lg' ? 'size-7' : 'size-5'} />
		{/if}
	</span>
{/if}

<style>
	@keyframes -global-tool-logo-in {
		from {
			opacity: 0;
			transform: translateY(6px) scale(0.86) rotate(-6deg);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
</style>
