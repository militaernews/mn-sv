<script lang="ts" generics="T">
	import type { Component, Snippet } from 'svelte';
	import IconTriangleAlert from '~icons/lucide/triangle-alert';
	import { m } from '#lib/paraglide/messages.js';
	import type { Section } from './section.js';

	let {
		title,
		icon: Icon,
		description,
		href,
		section,
		actions,
		children,
		id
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
		id?: string;
	} = $props();

	const headingId = $derived(id ?? `card-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`);
</script>

<section class="admin-card" aria-labelledby={headingId}>
	<header class="flex flex-wrap items-start justify-between gap-2">
		<div class="min-w-0">
			<h2
				id={headingId}
				class="flex items-center gap-2 text-base font-extrabold text-[var(--strong)]"
			>
				{#if Icon}<Icon class="size-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />{/if}
				{title}
			</h2>
			{#if description}<p class="mt-1 text-sm text-[var(--muted)]">{description}</p>{/if}
		</div>
		{#if href}
			<a class="admin-link" {href}>{m.adminOpenSection()}</a>
		{/if}
		{@render actions?.()}
	</header>
	<div class="mt-4">
		{#if section && !section.ok}
			<div class="admin-unavailable" role="status">
				<IconTriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
				<div>
					<strong class="block">{m.adminSectionUnavailable()}</strong>
					<code class="mt-1 block text-xs break-all opacity-80">{section.error}</code>
				</div>
			</div>
		{:else}
			{@render children((section?.ok ? section.data : undefined) as T)}
		{/if}
	</div>
</section>
