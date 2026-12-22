<script lang="ts">
	/** "What do you want to do?": leads from a wish in plain words to the tool for it. */
	import { flip } from 'svelte/animate';
	import { fade } from 'svelte/transition';
	import IconCornerDownLeft from '~icons/lucide/corner-down-left';
	import IconSearch from '~icons/lucide/search';
	import IconX from '~icons/lucide/x';
	import LoadingImage from './LoadingImage.svelte';
	import { openHref } from './navigate.js';
	import { rankWish } from './paletteSearch.js';
	import { m } from './paraglide/messages.js';
	import { followProject } from './projectLink.js';
	import type { Lang } from './projects.js';
	import { recentTools } from './recent.svelte.js';
	import { TASKS } from './tasks.js';

	let {
		lang,
		focus = $bindable(null)
	}: {
		lang: Lang;
		/** Id of the tool that is being looked at, for the radar next door. */
		focus?: string | null;
	} = $props();

	const IDLE = 6;
	const HITS = 5;

	let q = $state('');
	let all = $state(false);
	let pointed = $state<string | null>(null);

	const typed = $derived(q.trim().length > 0);
	const entries = $derived(
		TASKS.map((task) => ({
			...task,
			title: task.label(),
			text: `${task.project.text[lang].name} ${task.project.text[lang].tagline}`
		}))
	);
	const found = $derived(typed ? rankWish(entries, q).slice(0, HITS) : []);
	const shown = $derived(typed ? found : all ? entries : entries.slice(0, IDLE));

	$effect(() => {
		focus = pointed ?? found[0]?.project.id ?? null;
	});

	const calm = () =>
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	function searchSite() {
		window.dispatchEvent(new CustomEvent('open-command-palette', { detail: q.trim() }));
	}

	function onsubmit(event: SubmitEvent) {
		event.preventDefault();
		if (!typed) return;
		const [task] = found;
		if (!task) return searchSite();
		recentTools.add(task.project.id);
		void openHref(task.href);
	}
</script>

<form class="finder" role="search" {onsubmit}>
	<label for="task-q" class="finder-label">{m.homeTaskLabel()}</label>
	<div class="finder-field">
		<IconSearch class="size-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
		<input
			id="task-q"
			bind:value={q}
			type="text"
			autocomplete="off"
			enterkeyhint="go"
			placeholder="{m.taskSource()} …"
			aria-describedby="task-hint"
			onkeydown={(event) => {
				if (event.key === 'Escape' && q) {
					event.preventDefault();
					q = '';
				}
			}}
		/>
		{#if typed}
			<button type="button" class="finder-clear" onclick={() => (q = '')}>
				<IconX class="size-4" aria-hidden="true" />
				<span class="sr-only">{m.searchClear()}</span>
			</button>
		{/if}
	</div>

	<p id="task-hint" class="finder-hint" role="status">
		{typed && !found.length ? m.homeTaskNone() : m.homeTaskHint()}
	</p>
	<ul class={['tasks', !typed && !all && 'is-idle']}>
		{#each shown as task, i (task.id)}
			<li animate:flip={{ duration: calm() ? 0 : 220 }} in:fade={{ duration: calm() ? 0 : 160 }}>
				<a
					href={task.href}
					class={['task', typed && i === 0 && 'is-best']}
					rel={task.href.startsWith('/') ? undefined : 'noopener'}
					onpointerenter={() => (pointed = task.project.id)}
					onpointerleave={() => (pointed = null)}
					onfocus={() => (pointed = task.project.id)}
					onblur={() => (pointed = null)}
					onclick={(event) => followProject(event, { ...task.project, href: task.href })}
				>
					{#if task.project.image}
						<LoadingImage
							src={task.project.image}
							alt=""
							width="24"
							height="24"
							class="size-6 shrink-0 rounded-full"
						/>
					{:else if task.project.icon}
						<task.project.icon class="size-4 text-[var(--accent)]" aria-hidden="true" />
					{/if}
					<span>{task.title}</span>
					{#if typed && i === 0}
						<IconCornerDownLeft class="size-3.5 opacity-70" aria-hidden="true" />
					{/if}
				</a>
			</li>
		{/each}
		{#if typed && !found.length}
			<li>
				<button type="button" class="task is-best" onclick={searchSite}>
					<IconSearch class="size-4" aria-hidden="true" />
					{m.homeTaskSearch()}
				</button>
			</li>
		{:else if !typed && !all}
			<li>
				<button type="button" class="task is-more" onclick={() => (all = true)}>
					{m.homeTaskMore()} …
				</button>
			</li>
		{/if}
	</ul>
</form>

<style>
	.finder-label {
		display: block;
		font-size: 1.05rem;
		font-weight: 800;
		letter-spacing: -0.01em;
		color: var(--strong);
	}
	.finder-field {
		display: flex;
		min-height: 3.25rem;
		align-items: center;
		gap: 0.65rem;
		margin-top: 0.55rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding-inline: 1rem 0.35rem;
		box-shadow: 0 10px 30px -18px color-mix(in srgb, var(--accent) 60%, transparent);
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
	}
	.finder-field:focus-within {
		border-color: var(--accent);
		box-shadow: 0 0 0 4px var(--ring);
	}
	input {
		min-width: 0;
		flex: 1;
		align-self: stretch;
		background: transparent;
		font-size: 1rem;
		color: var(--strong);
		outline: none;
	}
	input::placeholder {
		color: var(--muted);
	}
	.finder-clear {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 0.75rem;
		color: var(--muted);
	}
	.finder-clear:hover {
		background: var(--bg-2);
		color: var(--strong);
	}
	.finder-hint {
		margin-top: 0.7rem;
		font-size: 0.85rem;
		color: var(--muted);
	}
	.tasks {
		display: flex;
		flex-wrap: wrap;
		gap: 0.45rem;
		margin-top: 0.5rem;
	}
	/* A phone shows one pill per row, so it starts with fewer. */
	@media (width < 30rem) {
		.is-idle li:nth-child(n + 5):not(:last-child) {
			display: none;
		}
	}
	.task {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: color-mix(in srgb, var(--card) 88%, transparent);
		padding: 0.25rem 0.95rem 0.25rem 0.55rem;
		font-size: 0.87rem;
		font-weight: 600;
		line-height: 1.2;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			background-color 150ms ease,
			transform 150ms ease;
	}
	.task:hover,
	.task:focus-visible {
		border-color: var(--accent);
		transform: translateY(-1px);
	}
	.task:active {
		transform: scale(0.98);
	}
	.task.is-best {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.task.is-more {
		padding-inline: 0.95rem;
		border-style: dashed;
		color: var(--accent);
	}
	@media (prefers-reduced-motion: reduce) {
		.task,
		.finder-field {
			transition: none;
		}
		.task:hover,
		.task:active {
			transform: none;
		}
	}
</style>
