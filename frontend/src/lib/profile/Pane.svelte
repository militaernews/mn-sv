<script lang="ts">
	/** One card of the profile: a heading with its sign and what belongs to it. */
	import type { Component, Snippet } from 'svelte';

	let {
		id,
		title,
		icon: Icon,
		side,
		children
	}: {
		id: string;
		title: string;
		icon: Component;
		/** Right of the heading, for example a switch. */
		side?: Snippet;
		children: Snippet;
	} = $props();
</script>

<section
	class="min-w-0 rounded-card border border-line bg-card pb-[1.3rem] text-[0.9375rem] leading-normal"
	aria-labelledby={id}
>
	<div class="flex min-h-8 items-center justify-between gap-4">
		<h2
			{id}
			class="flex items-center gap-[0.6rem] text-[1.125rem] font-extrabold tracking-[-0.01em] text-strong"
		>
			<Icon class="size-5 shrink-0 text-accent" aria-hidden="true" />{title}
		</h2>
		{@render side?.()}
	</div>
	{@render children()}
</section>
