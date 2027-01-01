<script lang="ts" generics="T">
	import type { Component, Snippet } from 'svelte';
	import type { ClassValue } from 'svelte/elements';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import { m } from '#lib/paraglide/messages.js';
	import type { Section } from './section.js';
	import SectionProblem from './SectionProblem.svelte';

	let {
		title,
		icon: Icon,
		description,
		href,
		section,
		actions,
		children,
		id,
		class: className
	}: {
		title: string;
		icon?: Component<{ class?: string; 'aria-hidden'?: 'true' }>;
		description?: string;
		/** Link to the full section; shown as "Open" in the header. */
		href?: string;
		/** When given, the body renders only if the section loaded; otherwise its error. */
		section?: Section<T>;
		actions?: Snippet;
		children: Snippet<[T]>;
		/** Lets an address point to the card, e.g. `#errors`. */
		id?: string;
		class?: ClassValue;
	} = $props();

	// Not made from the title: a Cyrillic one has no letters an id could use.
	const own = $props.id();
	const headingId = $derived(id ?? `card-${own}`);
</script>

<section
	class={[
		'min-w-0 rounded-card border border-line bg-card p-5 max-[26rem]:p-4 shadow-[0_12px_36px_#0000000d]',
		className
	]}
	aria-labelledby={headingId}
>
	<header class="flex flex-wrap items-start justify-between gap-2">
		<div class="min-w-0 flex-1 basis-48">
			<h2
				id={headingId}
				class="scroll-mt-[calc(var(--site-header)_+_1.25rem)] flex items-center gap-2 text-base font-extrabold text-strong"
			>
				{#if Icon}<Icon class="size-5 shrink-0 text-accent" aria-hidden="true" />{/if}
				{title}
			</h2>
			{#if description}<p class="mt-1 text-sm text-muted">{description}</p>{/if}
		</div>
		{#if href}
			<a
				class="inline-flex min-h-11 items-center gap-1 -my-2.5 text-[0.8125rem] font-bold text-accent whitespace-nowrap hover:underline hover:underline-offset-[3px]"
				{href}
				aria-label="{m.adminOpenSection()}: {title}"
			>
				{m.adminOpenSection()}
				<IconArrowRight class="size-3.5" aria-hidden="true" />
			</a>
		{/if}
		{@render actions?.()}
	</header>
	<div class="mt-4">
		{#if section && !section.ok}
			<SectionProblem error={section.error} />
		{:else}
			{@render children((section?.ok ? section.data : undefined) as T)}
		{/if}
	</div>
</section>
