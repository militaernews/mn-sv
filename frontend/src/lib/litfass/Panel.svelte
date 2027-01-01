<script lang="ts">
	/** One part of the advert form with its heading. */
	import type { Snippet } from 'svelte';
	import type { NavIcon } from '#lib/sitePages.js';

	let {
		id,
		icon: Icon,
		title,
		text,
		children
	}: { id: string; icon: NavIcon; title: string; text: string; children: Snippet } = $props();
</script>

<section
	aria-labelledby="{id}-title"
	class="grid gap-5 rounded-[1.25rem] border border-line bg-card p-5 max-[30rem]:p-4"
>
	<header class="flex items-start gap-3">
		<span
			aria-hidden="true"
			class="grid size-9 flex-none place-items-center rounded-full bg-accent-soft text-accent"
			><Icon class="size-4" /></span
		>
		<div>
			<h2
				id="{id}-title"
				tabindex="-1"
				class="scroll-mt-[calc(var(--site-header)_+_1.75rem)] text-[1.05rem] leading-tight font-extrabold text-strong outline-none"
			>
				{title}
			</h2>
			<p class="mt-[0.15rem] text-[0.8rem] text-muted">{text}</p>
		</div>
	</header>
	{@render children()}
</section>
