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

<header class={['mn-page-head', extra]}>
	<div class="mn-page-head-main">
		{#if back}
			<a class="mn-back" href={back.href}>
				<IconArrowLeft class="size-4" aria-hidden="true" />
				{back.label}
			</a>
		{/if}
		{#if eyebrow}
			<p class="mn-eyebrow">{eyebrow}</p>
		{/if}
		<div class="mn-page-title-row">
			{#if Icon}
				<span class="mn-page-icon">
					<Icon class="size-6" aria-hidden="true" />
				</span>
			{/if}
			<h1 class="mn-page-title" {id} lang={titleLang}>{title}</h1>
		</div>
		{#if lead}<p class="mn-page-lead" lang={leadLang}>{lead}</p>{/if}
		{@render children?.()}
	</div>
	{#if actions}
		<div class="mn-page-actions">{@render actions()}</div>
	{/if}
</header>
