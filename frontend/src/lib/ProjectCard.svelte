<script lang="ts">
	/** One tool, bot or game: a large tile (optionally with its feature list) or a compact row. */
	import LoadingImage from '#lib/LoadingImage.svelte';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconArrowUpRight from '~icons/lucide/arrow-up-right';
	import IconCheck from '~icons/lucide/check';
	import IconLock from '~icons/lucide/lock';
	import IconSend from '~icons/lucide/send';
	import { tilt } from './tilt.js';
	import { highlight } from './highlight.js';
	import { m } from './paraglide/messages.js';
	import { prefs } from './prefs.svelte.js';
	import { openExternal } from './telegram.js';
	import { recentTools } from './recent.svelte.js';
	import type { Lang, Project } from './projects.js';

	let {
		project,
		lang,
		variant = 'tile',
		features = false,
		query = '',
		active = false
	}: {
		project: Project;
		lang: Lang;
		variant?: 'tile' | 'row';
		/** Show the project's feature list under the description (tiles only). */
		features?: boolean;
		/** Search text to highlight inside the name, tagline and description. */
		query?: string;
		/** Chosen with the arrow keys in the search box. */
		active?: boolean;
	} = $props();

	const text = $derived(project.text[lang]);
	const external = $derived(!project.href.startsWith('/'));
	const telegram = $derived(project.href.startsWith('https://t.me/'));

	/** Telegram handles external URLs itself; a target="_blank" opens a separate browser there. */
	function open(event: MouseEvent) {
		recentTools.add(project.id);
		if (!prefs.telegram || !external) return;
		event.preventDefault();
		openExternal(project.href);
	}
</script>

{#snippet hi(value: string)}
	{#each highlight(value, query) as seg, i (i)}{#if seg.hit}<mark class="hl">{seg.text}</mark
			>{:else}{seg.text}{/if}{/each}
{/snippet}

{#snippet arrow()}
	{#if telegram}
		<IconSend class="card-arrow" aria-hidden="true" />
	{:else if external}
		<IconArrowUpRight class="card-arrow" aria-hidden="true" />
	{:else}
		<IconArrowRight class="card-arrow" aria-hidden="true" />
	{/if}
{/snippet}

{#snippet picture(size: 40 | 48)}
	{const box = $derived(size === 48 ? 'size-12' : 'size-10')}
	{#if project.image}
		<span class="{box} inline-block shrink-0 overflow-hidden rounded-full">
			<LoadingImage
				src={project.image}
				alt=""
				width={String(size)}
				height={String(size)}
				class="{box} rounded-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.06] group-focus-visible:scale-[1.06]"
			/>
		</span>
	{:else if project.icon}
		<span
			class="{box} grid shrink-0 place-items-center rounded-full bg-[var(--bg-2)] text-[var(--accent)] transition-transform duration-300 ease-out group-hover:scale-[1.06] group-focus-visible:scale-[1.06]"
		>
			<project.icon class="size-1/2" aria-hidden="true" />
		</span>
	{/if}
{/snippet}

{#if variant === 'row'}
	<a
		id={project.id}
		href={project.href}
		onclick={open}
		class="row group card"
		class:kb-active={active}
		rel={external ? 'noopener' : undefined}
	>
		{@render picture(40)}
		<span class="min-w-0 flex-1">
			<span
				class="flex items-center gap-1.5 font-bold text-[var(--strong)]"
				style:font-family={project.font === 'baloo' ? 'var(--font-ww3)' : undefined}
			>
				{@render hi(text.name)}
				{#if project.requiresLogin}
					<IconLock class="size-3 text-[var(--muted)]" aria-label={m.uiNeedsLogin()} />
				{/if}
			</span>
			<span class="block truncate text-sm text-[var(--muted)]">{@render hi(text.tagline)}</span>
		</span>
		{@render arrow()}
	</a>
{:else}
	<a
		id={project.id}
		href={project.href}
		onclick={open}
		use:tilt
		class="tile group card"
		class:kb-active={active}
		rel={external ? 'noopener' : undefined}
	>
		<div class="flex items-center gap-3">
			{@render picture(48)}
			<div class="min-w-0">
				<h3
					class="font-display text-lg font-extrabold tracking-tight text-[var(--strong)]"
					style:font-family={project.font === 'baloo' ? 'var(--font-ww3)' : undefined}
				>
					{@render hi(text.name)}
				</h3>
				<p class="text-[0.7rem] font-bold tracking-widest text-[var(--accent)] uppercase">
					{text.audience}
				</p>
				{#if project.requiresLogin}
					<p class="mt-0.5 flex items-center gap-1 text-xs text-[var(--muted)]">
						<IconLock class="size-3" aria-hidden="true" />
						{m.uiNeedsLogin()}
					</p>
				{/if}
			</div>
			{@render arrow()}
		</div>
		<p class="mt-3 text-sm font-semibold text-[var(--strong)]">{@render hi(text.tagline)}</p>
		<p class="mt-1 text-sm leading-relaxed text-[var(--muted)] {features ? '' : 'line-clamp-3'}">
			{@render hi(text.description)}
		</p>
		{#if features && text.features.length}
			<ul class="mt-3 grid gap-1.5 text-sm text-[var(--strong)]">
				{#each text.features as feature (feature)}
					<li class="flex items-start gap-2">
						<IconCheck class="mt-0.5 size-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
						<span>{feature}</span>
					</li>
				{/each}
			</ul>
		{/if}
	</a>
{/if}

<style>
	.card {
		position: relative;
		overflow: hidden;
		display: block;
		height: 100%;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease,
			transform 150ms ease;
	}
	.card::before {
		content: '';
		position: absolute;
		inset: 0;
		background: radial-gradient(
			420px circle at var(--px, 50%) var(--py, 50%),
			color-mix(in srgb, var(--accent) 14%, transparent),
			transparent 60%
		);
		opacity: 0;
		transition: opacity 180ms ease;
		pointer-events: none;
	}
	.card:hover::before,
	.card:focus-visible::before,
	.card:global([data-tilt])::before {
		opacity: 1;
	}
	.tile {
		padding: 1.125rem;
	}
	.row {
		display: flex;
		flex-direction: row;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem 1rem;
	}
	.card:not(:global([data-tilt])):hover,
	.card:not(:global([data-tilt])):focus-visible {
		border-color: color-mix(in srgb, var(--accent) 60%, transparent);
		box-shadow: 0 12px 36px #0002;
		transform: translateY(-2px);
	}
	.card:global([data-tilt]) {
		border-color: color-mix(in srgb, var(--accent) 60%, transparent);
		box-shadow: 0 16px 44px #0003;
	}
	.card :global(.card-arrow) {
		margin-left: auto;
		width: 1.125rem;
		height: 1.125rem;
		flex-shrink: 0;
		color: var(--muted);
		transition:
			color 150ms ease,
			transform 150ms ease;
	}
	.group:hover :global(.card-arrow) {
		color: var(--accent);
		transform: translateX(2px);
	}
	.card.kb-active {
		border-color: var(--accent);
		box-shadow:
			0 0 0 3px var(--ring),
			0 12px 36px #0002;
		animation: kb-pop 260ms cubic-bezier(0.2, 1.4, 0.3, 1);
	}
	@keyframes kb-pop {
		0% {
			transform: scale(0.985);
		}
		60% {
			transform: scale(1.012);
		}
		100% {
			transform: scale(1);
		}
	}
	.hl {
		border-radius: 0.3em;
		padding: 0 0.12em;
		background: color-mix(in srgb, var(--accent) 24%, transparent);
		color: inherit;
		animation: hl-in 180ms ease-out;
	}
	@keyframes hl-in {
		from {
			background: transparent;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.hl {
			animation: none;
		}
		.card.kb-active {
			animation: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.card,
		.card::before,
		.card :global(.card-arrow) {
			transition: none;
		}
		.card:hover {
			transform: none;
		}
	}
</style>
