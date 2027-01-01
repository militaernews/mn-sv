<script lang="ts">
	/** One tool, bot or game: a large tile (optionally with its feature list) or a compact row. */
	import LoadingImage from '#lib/LoadingImage.svelte';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconArrowUpRight from '~icons/lucide/arrow-up-right';
	import IconCheck from '~icons/lucide/check';
	import IconLock from '~icons/lucide/lock';
	import IconSend from '~icons/lucide/send';
	import { tilt } from './tilt.js';
	import { highlightWords } from './highlight.js';
	import { m } from './paraglide/messages.js';
	import { followProject } from './projectLink.js';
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

	const cardBase =
		'group relative h-full overflow-hidden rounded-2xl border border-line bg-card transition-[border-color,box-shadow,translate] duration-150 before:pointer-events-none before:absolute before:inset-0 before:bg-[radial-gradient(420px_circle_at_var(--px,50%)_var(--py,50%),color-mix(in_srgb,var(--accent)_14%,transparent),transparent_60%)] before:opacity-0 before:transition-opacity before:duration-[180ms] hover:before:opacity-100 focus-visible:before:opacity-100 [&[data-tilt]]:before:opacity-100 [&:not([data-tilt])]:hover:-translate-y-0.5 [&:not([data-tilt])]:hover:border-[color-mix(in_srgb,var(--accent)_60%,transparent)] [&:not([data-tilt])]:hover:shadow-[0_12px_36px_#0002] [&:not([data-tilt])]:focus-visible:-translate-y-0.5 [&:not([data-tilt])]:focus-visible:border-[color-mix(in_srgb,var(--accent)_60%,transparent)] [&:not([data-tilt])]:focus-visible:shadow-[0_12px_36px_#0002] [&[data-tilt]]:border-[color-mix(in_srgb,var(--accent)_60%,transparent)] [&[data-tilt]]:shadow-[0_16px_44px_#0003] motion-reduce:transition-none motion-reduce:before:transition-none motion-reduce:hover:translate-y-0 motion-reduce:focus-visible:translate-y-0';
	const activeClass =
		'border-accent! shadow-[0_0_0_3px_var(--ring),0_12px_36px_#0002]! motion-safe:animate-[kb-pop_260ms_cubic-bezier(0.2,1.4,0.3,1)]';
</script>

{#snippet hi(value: string)}
	{#each highlightWords(value, query) as seg, i (i)}{#if seg.hit}<mark
				class="rounded-[0.3em] bg-accent/25 px-[0.12em] text-inherit motion-safe:animate-[hl-in_180ms_ease-out]"
				>{seg.text}</mark
			>{:else}{seg.text}{/if}{/each}
{/snippet}

{#snippet arrow()}
	{#if telegram}
		<IconSend
			class="card-arrow ml-auto size-[1.125rem] shrink-0 text-muted transition-[color,translate] duration-150 group-hover:translate-x-0.5 group-hover:text-accent motion-reduce:transition-none"
			aria-hidden="true"
		/>
	{:else if external}
		<IconArrowUpRight
			class="card-arrow ml-auto size-[1.125rem] shrink-0 text-muted transition-[color,translate] duration-150 group-hover:translate-x-0.5 group-hover:text-accent motion-reduce:transition-none"
			aria-hidden="true"
		/>
	{:else}
		<IconArrowRight
			class="card-arrow ml-auto size-[1.125rem] shrink-0 text-muted transition-[color,translate] duration-150 group-hover:translate-x-0.5 group-hover:text-accent motion-reduce:transition-none"
			aria-hidden="true"
		/>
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
			class="{box} grid shrink-0 place-items-center rounded-full bg-page-2 text-accent transition-transform duration-300 ease-out group-hover:scale-[1.06] group-focus-visible:scale-[1.06]"
		>
			<project.icon class="size-1/2" aria-hidden="true" />
		</span>
	{/if}
{/snippet}

{#if variant === 'row'}
	<a
		id={project.id}
		href={project.href}
		onclick={(event) => followProject(event, project)}
		class={['row flex flex-row items-center gap-3 pr-4 pl-4 py-3', cardBase, active && activeClass]}
		rel={external ? 'noopener' : undefined}
	>
		{@render picture(40)}
		<span class="min-w-0 flex-1">
			<span
				class="flex items-center gap-1.5 font-bold text-strong"
				style:font-family={project.font === 'baloo' ? 'var(--font-ww3)' : undefined}
			>
				{@render hi(text.name)}
				{#if project.requiresLogin}
					<IconLock class="size-3 text-muted" aria-label={m.uiNeedsLogin()} />
				{/if}
			</span>
			<span class="block truncate text-sm text-muted">{@render hi(text.tagline)}</span>
		</span>
		{@render arrow()}
	</a>
{:else}
	<a
		id={project.id}
		href={project.href}
		onclick={(event) => followProject(event, project)}
		use:tilt
		class={['block p-[1.125rem]', cardBase, active && activeClass]}
		rel={external ? 'noopener' : undefined}
	>
		<div class="flex items-center gap-3">
			{@render picture(48)}
			<div class="min-w-0">
				<h3
					class="font-display text-lg font-extrabold tracking-tight text-strong"
					style:font-family={project.font === 'baloo' ? 'var(--font-ww3)' : undefined}
				>
					{@render hi(text.name)}
				</h3>
				<p class="text-[0.7rem] font-bold tracking-widest text-accent uppercase">
					{text.audience}
				</p>
				{#if project.requiresLogin}
					<p class="mt-0.5 flex items-center gap-1 text-xs text-muted">
						<IconLock class="size-3" aria-hidden="true" />
						{m.uiNeedsLogin()}
					</p>
				{/if}
			</div>
			{@render arrow()}
		</div>
		<p class="mt-3 text-sm font-semibold text-strong">{@render hi(text.tagline)}</p>
		<p class="mt-1 text-sm leading-relaxed text-muted {features ? '' : 'line-clamp-3'}">
			{@render hi(text.description)}
		</p>
		{#if features && text.features.length}
			<ul class="mt-3 hidden gap-1.5 text-sm text-strong sm:grid">
				{#each text.features as feature (feature)}
					<li class="flex items-start gap-2">
						<IconCheck class="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
						<span>{feature}</span>
					</li>
				{/each}
			</ul>
		{/if}
	</a>
{/if}

<style>
	@keyframes -global-kb-pop {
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
	@keyframes -global-hl-in {
		from {
			background: transparent;
		}
	}
</style>
