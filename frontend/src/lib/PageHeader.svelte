<script lang="ts">
	/** One page title block for the whole site: eyebrow, title, lead and actions. */
	import type { Component, Snippet } from 'svelte';
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import type { NavIcon } from './sitePages.js';

	let {
		title,
		lead,
		titleLang,
		leadLang,
		eyebrow,
		icon: Icon,
		back,
		actions,
		children,
		id,
		class: extra = ''
	}: {
		title: string;
		lead?: string;
		titleLang?: string;
		leadLang?: string;
		eyebrow?: string;
		icon?: NavIcon | Component<{ class?: string; 'aria-hidden'?: 'true' }>;
		back?: { href: string; label: string };
		actions?: Snippet;
		children?: Snippet;
		id?: string;
		class?: string;
	} = $props();
</script>

<header
	class={[
		'mb-[clamp(1.25rem,2.5vw,2rem)] flex flex-wrap items-end justify-between gap-x-6 gap-y-4',
		extra
	]}
>
	<div class="min-w-0 flex-[1_1_32rem]">
		{#if back}
			<a
				class="mb-2.5 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-accent hover:underline"
				href={back.href}
			>
				<IconArrowLeft class="size-4" aria-hidden="true" />
				{back.label}
			</a>
		{/if}
		{#if eyebrow}
			<p
				class="mb-[0.4rem] flex items-center gap-[0.4rem] text-[0.72rem] font-extrabold tracking-[0.12em] text-accent uppercase"
			>
				{eyebrow}
			</p>
		{/if}
		<div class="flex min-w-0 items-center gap-3">
			{#if Icon}
				<span
					class="grid size-11 flex-none place-items-center rounded-[0.9rem] bg-accent-soft text-accent"
				>
					<Icon class="size-6" aria-hidden="true" />
				</span>
			{/if}
			<h1
				class="min-w-0 font-display text-[clamp(1.75rem,1.35rem_+_1.5vw,2.5rem)] leading-[1.1] font-extrabold tracking-[-0.02em] text-strong [overflow-wrap:anywhere]"
				{id}
				lang={titleLang}
			>
				{title}
			</h1>
		</div>
		{#if lead}<p
				class="mt-[0.55rem] max-w-[68ch] text-base leading-[1.6] text-pretty text-muted"
				lang={leadLang}
			>
				{lead}
			</p>{/if}
		{@render children?.()}
	</div>
	{#if actions}
		<div class="flex flex-wrap items-center gap-2">{@render actions()}</div>
	{/if}
</header>
