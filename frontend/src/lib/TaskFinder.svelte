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

	const taskBase =
		'inline-flex min-h-11 items-center gap-2 rounded-full border py-1 pr-[0.95rem] text-[0.87rem] font-semibold leading-[1.2] transition-[border-color,background-color,transform] duration-150 ease-[ease] hover:border-accent hover:[transform:translateY(-1px)] focus-visible:border-accent focus-visible:[transform:translateY(-1px)] active:[transform:scale(0.98)] motion-reduce:transition-none motion-reduce:hover:[transform:none] motion-reduce:focus-visible:[transform:none] motion-reduce:active:[transform:none]';
	const taskTone = (best: boolean, more = false) =>
		more
			? 'border-dashed border-line bg-[color-mix(in_srgb,var(--card)_88%,transparent)] pl-[0.95rem] text-accent'
			: best
				? 'border-accent bg-accent-soft pl-[0.55rem] text-strong'
				: 'border-line bg-[color-mix(in_srgb,var(--card)_88%,transparent)] pl-[0.55rem] text-strong';
</script>

<form role="search" {onsubmit}>
	<label for="task-q" class="block text-[1.05rem] font-extrabold tracking-[-0.01em] text-strong"
		>{m.homeTaskLabel()}</label
	>
	<div
		class="mt-[0.55rem] flex min-h-[3.25rem] items-center gap-[0.65rem] rounded-2xl border border-line bg-card pr-[0.35rem] pl-4 shadow-[0_10px_30px_-18px_color-mix(in_srgb,var(--accent)_60%,transparent)] transition-[border-color,box-shadow] duration-150 ease-[ease] focus-within:border-accent focus-within:shadow-[0_0_0_4px_var(--ring)] motion-reduce:transition-none"
	>
		<IconSearch class="size-5 shrink-0 text-accent" aria-hidden="true" />
		<input
			id="task-q"
			bind:value={q}
			type="text"
			autocomplete="off"
			enterkeyhint="go"
			placeholder="{m.taskSource()} …"
			aria-describedby="task-hint"
			class="min-w-0 flex-1 self-stretch bg-transparent text-[1rem] text-strong outline-none placeholder:text-muted"
			onkeydown={(event) => {
				if (event.key === 'Escape' && q) {
					event.preventDefault();
					q = '';
				}
			}}
		/>
		{#if typed}
			<button
				type="button"
				class="grid size-11 place-items-center rounded-xl text-muted hover:bg-page-2 hover:text-strong"
				onclick={() => (q = '')}
			>
				<IconX class="size-4" aria-hidden="true" />
				<span class="sr-only">{m.searchClear()}</span>
			</button>
		{/if}
	</div>

	<p id="task-hint" class="mt-[0.7rem] text-[0.85rem] text-muted" role="status">
		{typed && !found.length ? m.homeTaskNone() : m.homeTaskHint()}
	</p>
	<ul class="mt-2 flex flex-wrap gap-[0.45rem]">
		{#each shown as task, i (task.id)}
			<li
				class={!typed && !all && i >= 4 ? 'max-[30rem]:hidden' : undefined}
				animate:flip={{ duration: calm() ? 0 : 220 }}
				in:fade={{ duration: calm() ? 0 : 160 }}
			>
				<a
					href={task.href}
					class={[taskBase, taskTone(typed && i === 0)]}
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
						<task.project.icon class="size-4 text-accent" aria-hidden="true" />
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
				<button type="button" class={[taskBase, taskTone(true)]} onclick={searchSite}>
					<IconSearch class="size-4" aria-hidden="true" />
					{m.homeTaskSearch()}
				</button>
			</li>
		{:else if !typed && !all}
			<li>
				<button
					type="button"
					class={[taskBase, taskTone(false, true)]}
					onclick={() => (all = true)}
				>
					{m.homeTaskMore()} …
				</button>
			</li>
		{/if}
	</ul>
</form>
