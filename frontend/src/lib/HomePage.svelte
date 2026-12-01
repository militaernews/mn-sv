<script lang="ts">
	import LoadingImage from '#lib/LoadingImage.svelte';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconArrowUpRight from '~icons/lucide/arrow-up-right';
	import IconBook from '~icons/lucide/book-open';
	import IconLock from '~icons/lucide/lock';
	import IconSend from '~icons/lucide/send';
	import SeoHead from './SeoHead.svelte';
	import SiteFooter from './SiteFooter.svelte';
	import { m } from './paraglide/messages.js';
	import { localeState } from './locale.svelte.js';
	import { prefs } from './prefs.svelte.js';
	import { openExternal } from './telegram.js';
	import { PROJECTS, type Project } from './projects.js';

	const lang = $derived(localeState.value);
	const inTg = $derived(prefs.telegram);

	/** Telegram handles external URLs itself; a target="_blank" opens a separate browser there. */
	const external = (href: string) => (event: MouseEvent) => {
		if (!inTg || href.startsWith('/')) return;
		event.preventDefault();
		openExternal(href);
	};
	const isExternal = (href: string) => !href.startsWith('/');

	const tools = PROJECTS.filter((project) => project.kind === 'tool');
	const more = [
		...PROJECTS.filter((project) => project.kind === 'bot'),
		...PROJECTS.filter((project) => project.kind === 'game')
	];
</script>

{#key localeState.value}
	<SeoHead title={m.uiTitle()} description={m.uiDescription()} path="/" />

	<main class="mx-auto w-full max-w-6xl min-w-0 px-4 sm:px-6 {inTg ? 'pb-8' : 'pb-16'}">
		<header class="intro {inTg ? 'py-6' : 'py-10 sm:py-16'}">
			<svg class="radar" viewBox="0 0 400 400" aria-hidden="true">
				{#each [60, 110, 160, 196] as r (r)}
					<circle cx="200" cy="200" {r} />
				{/each}
				<path class="sweep" d="M200 200 L200 4 A196 196 0 0 1 339 61 Z" />
			</svg>
			<div class="relative max-w-2xl">
				<h1
					class="text-3xl font-extrabold tracking-tight text-[var(--strong)] {inTg
						? 'sm:text-4xl'
						: 'sm:text-5xl'}"
				>
					{m.uiTitle()}
				</h1>
				<p class="mt-4 text-base leading-relaxed text-[var(--muted)] sm:text-lg">
					{m.uiLead()}
				</p>
				<div class="mt-6 flex flex-wrap gap-3">
					<a href="#tools" class="cta">
						{m.uiToolsTitle()}
						<IconArrowRight class="size-4" aria-hidden="true" />
					</a>
					<a href="/about" class="cta-quiet">
						<IconBook class="size-4" aria-hidden="true" />
						{m.uiAboutCta()}
					</a>
				</div>
			</div>
		</header>

		<section id="tools" aria-labelledby="tools-title" class="scroll-mt-24">
			<div class="section-head">
				<h2 id="tools-title">{m.uiToolsTitle()}</h2>
				<p>{m.uiToolsText()}</p>
			</div>
			<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{#each tools as project (project.id)}
					{@const text = project.text[lang]}
					<li>
						<a
							id={project.id}
							href={project.href}
							onclick={external(project.href)}
							class="tile group"
							rel={isExternal(project.href) ? 'noopener' : undefined}
						>
							<div class="flex items-center gap-3">
								{#if project.image}
									<LoadingImage
										src={project.image}
										alt=""
										width="48"
										height="48"
										class="size-12 shrink-0 rounded-full object-cover"
									/>
								{/if}
								<div class="min-w-0">
									<h3 class="text-lg font-extrabold tracking-tight text-[var(--strong)]">
										{text.name}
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
								{#if isExternal(project.href)}
									<IconArrowUpRight class="tile-arrow" aria-hidden="true" />
								{:else}
									<IconArrowRight class="tile-arrow" aria-hidden="true" />
								{/if}
							</div>
							<p class="mt-3 text-sm font-semibold text-[var(--strong)]">{text.tagline}</p>
							<p class="mt-1 line-clamp-3 text-sm leading-relaxed text-[var(--muted)]">
								{text.description}
							</p>
						</a>
					</li>
				{/each}
			</ul>
		</section>

		<section aria-labelledby="more-title" class="mt-12 sm:mt-16">
			<div class="section-head">
				<h2 id="more-title">{m.uiMoreTitle()}</h2>
				<p>{m.uiMoreText()}</p>
			</div>
			<ul class="grid grid-cols-1 gap-2 sm:grid-cols-2">
				{#each more as project (project.id)}
					{@const text = project.text[lang]}
					<li>
						<a
							id={project.id}
							href={project.href}
							onclick={external(project.href)}
							class="row group"
							rel="noopener"
						>
							{#if project.image}
								<LoadingImage
									src={project.image}
									alt=""
									width="40"
									height="40"
									class="size-10 shrink-0 rounded-full object-cover"
								/>
							{/if}
							<span class="min-w-0 flex-1">
								<span
									class="block font-bold text-[var(--strong)]"
									style:font-family={project.font === 'baloo' ? 'var(--font-ww3)' : undefined}
								>
									{text.name}
								</span>
								<span class="block truncate text-sm text-[var(--muted)]">{text.tagline}</span>
							</span>
							{#if project.href.startsWith('https://t.me/')}
								<IconSend class="tile-arrow" aria-hidden="true" />
							{:else}
								<IconArrowUpRight class="tile-arrow" aria-hidden="true" />
							{/if}
						</a>
					</li>
				{/each}
			</ul>
		</section>

		<section
			aria-labelledby="about-title"
			class="mt-12 flex flex-col items-start gap-4 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 sm:mt-16 sm:flex-row sm:items-center sm:p-8"
		>
			<div class="flex-1">
				<h2 id="about-title" class="text-xl font-extrabold text-[var(--strong)]">
					{m.uiAboutTitle()}
				</h2>
				<p class="mt-1 text-[var(--muted)]">{m.uiAboutText()}</p>
			</div>
			<a href="/about" class="cta">
				{m.uiAboutCta()}
				<IconArrowRight class="size-4" aria-hidden="true" />
			</a>
		</section>

		<SiteFooter />
	</main>
{/key}

<style>
	.intro {
		position: relative;
		overflow: clip;
	}
	.radar {
		position: absolute;
		right: 0;
		top: 50%;
		width: min(20rem, 70vw);
		transform: translateY(-50%);
		pointer-events: none;
		opacity: 0.55;
	}
	.radar circle {
		fill: none;
		stroke: var(--ring);
		stroke-width: 1.5;
	}
	.radar .sweep {
		fill: var(--ring);
		transform-origin: 200px 200px;
		animation: sweep 8s linear infinite;
	}
	@keyframes sweep {
		to {
			transform: rotate(360deg);
		}
	}
	@media (max-width: 640px) {
		.radar {
			opacity: 0.25;
			right: -6rem;
		}
	}
	.section-head {
		margin-bottom: 1rem;
	}
	.section-head h2 {
		font-size: 1.5rem;
		font-weight: 800;
		letter-spacing: -0.02em;
		color: var(--strong);
	}
	.section-head p {
		margin-top: 0.25rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.tile,
	.row {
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
	.tile {
		padding: 1.125rem;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem 1rem;
	}
	.tile:hover,
	.row:hover,
	.tile:focus-visible,
	.row:focus-visible {
		border-color: color-mix(in srgb, var(--accent) 60%, transparent);
		box-shadow: 0 12px 36px #0002;
		transform: translateY(-2px);
	}
	:global(.tile-arrow) {
		margin-left: auto;
		width: 1.125rem;
		height: 1.125rem;
		flex-shrink: 0;
		color: var(--muted);
		transition:
			color 150ms ease,
			transform 150ms ease;
	}
	.group:hover :global(.tile-arrow) {
		color: var(--accent);
		transform: translateX(2px);
	}
	.cta,
	.cta-quiet {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		border-radius: 999px;
		padding: 0.625rem 1.125rem;
		font-size: 0.875rem;
		font-weight: 700;
		transition:
			filter 150ms ease,
			border-color 150ms ease,
			color 150ms ease;
	}
	.cta {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.cta:hover {
		filter: brightness(1.1);
	}
	.cta-quiet {
		border: 1px solid var(--line);
		background: var(--card);
		color: var(--strong);
	}
	.cta-quiet:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	@media (prefers-reduced-motion: reduce) {
		.radar .sweep {
			animation: none;
		}
		.tile,
		.row,
		:global(.tile-arrow) {
			transition: none;
		}
		.tile:hover,
		.row:hover {
			transform: none;
		}
	}
</style>
