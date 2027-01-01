<script lang="ts">
	/** The texts Newsmix cuts from the posts of a channel, with a place to try them on a post before
	 *  they decide what is passed on. */
	import { prefersReducedMotion } from 'svelte/motion';
	import { slide } from 'svelte/transition';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import IconPlus from '~icons/lucide/plus';
	import IconX from '~icons/lucide/x';
	import { m } from '#lib/paraglide/messages.js';
	import { applyCuts } from './cuts.js';

	let { values = $bindable([]) }: { values: string[] } = $props();

	let text = $state('');
	let post = $state('');
	const duration = $derived(prefersReducedMotion.current ? 0 : 160);
	/** The text that is being typed counts already. */
	const result = $derived(
		post.trim() ? applyCuts(post.trim(), text.trim() ? [...values, text] : values) : null
	);

	function add() {
		const value = text.trim();
		if (value && !values.includes(value)) values = [...values, value];
		text = '';
	}
</script>

<p class="text-[0.8rem] leading-[1.45] text-muted" id="nm-cuts-hint">{m.nmBloatsHint()}</p>
<div class="mt-[0.6rem] flex gap-2">
	<!-- Leaving the field adds the text as well, so it cannot get lost on the way to the button. -->
	<input
		id="nm-cut"
		class="input h-auto min-h-11 w-full rounded-[var(--radius-field,0.75rem)] border-line bg-card px-3 text-base text-ink transition-[border-color,background-color,box-shadow] duration-150 placeholder:text-muted placeholder:opacity-75 focus:border-accent focus:outline-none focus:shadow-[0_0_0_3px_var(--ring)]"
		autocomplete="off"
		placeholder={m.nmBloatsPlaceholder()}
		aria-label={m.nmFieldBloats()}
		aria-describedby="nm-cuts-hint"
		bind:value={text}
		onchange={add}
		onkeydown={(event) => {
			if (event.key !== 'Enter' || event.isComposing) return;
			event.preventDefault();
			add();
		}}
	/>
	<button
		type="button"
		class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
		onclick={add}
		disabled={!text.trim()}
	>
		<IconPlus class="size-4" aria-hidden="true" />{m.nmBloatsAdd()}
	</button>
</div>
{#if values.length}
	<ul class="mt-[0.6rem]">
		{#each values as value (value)}
			<li
				class="mt-[0.35rem] flex items-center gap-2 rounded-[0.6rem] bg-code pl-3 first:mt-0"
				transition:slide={{ duration }}
			>
				<input type="hidden" name="bloats" {value} />
				<code class="min-w-0 flex-1 text-[0.85rem] wrap-anywhere text-ink">{value}</code>
				<button
					type="button"
					class="grid size-11 flex-none place-items-center rounded-full text-muted hover:text-[color-mix(in_srgb,var(--color-error)_72%,var(--ink))]"
					aria-label={m.nmCutRemove({ text: value })}
					onclick={() => (values = values.filter((other) => other !== value))}
				>
					<IconX class="size-4" aria-hidden="true" />
				</button>
			</li>
		{/each}
	</ul>
	<p
		class="mt-[0.6rem] flex items-center gap-[0.4rem] text-[0.8rem] leading-[1.45] font-semibold text-ink"
		transition:slide={{ duration }}
	>
		<IconCircleAlert
			class="size-4 shrink-0 text-[color-mix(in_srgb,var(--color-warning)_70%,var(--ink))]"
			aria-hidden="true"
		/>{m.nmCutRule()}
	</p>
{:else}
	<p class="mt-[0.6rem] text-[0.8rem] leading-[1.45] text-muted">{m.nmBloatsEmpty()}</p>
{/if}

<details class="mt-3 border-t border-line">
	<summary
		class="flex min-h-11 w-fit cursor-pointer items-center text-sm font-bold text-strong underline underline-offset-[0.2em]"
		>{m.nmCutTry()}</summary
	>
	<textarea
		class="textarea field-sizing-content h-auto max-h-[18rem] min-h-[6rem] w-full rounded-[var(--radius-field,0.75rem)] border-line bg-card px-3 py-[0.6rem] text-base text-ink transition-[border-color,background-color,box-shadow] duration-150 placeholder:text-muted placeholder:opacity-75 focus:border-accent focus:outline-none focus:shadow-[0_0_0_3px_var(--ring)]"
		rows="4"
		placeholder={m.nmCutTryPlaceholder()}
		aria-label={m.nmCutTryPlaceholder()}
		bind:value={post}></textarea>
	<div aria-live="polite">
		{#if result && !result.passes}
			<p
				class="mt-[0.6rem] flex items-center gap-[0.4rem] text-[0.8rem] leading-[1.45] font-semibold text-ink"
			>
				<IconCircleAlert
					class="size-4 shrink-0 text-[color-mix(in_srgb,var(--color-warning)_70%,var(--ink))]"
					aria-hidden="true"
				/>{m.nmCutNone()}
			</p>
		{:else if result}
			<p class="mt-[0.6rem] text-[0.8rem] font-semibold text-muted">{m.nmCutStays()}</p>
			<p
				class="mt-[0.3rem] rounded-[0.8rem] bg-code px-[0.85rem] py-[0.65rem] text-[0.9rem] leading-[1.5] whitespace-pre-wrap wrap-anywhere text-ink"
			>
				{#each result.parts as part, i (i)}
					{#if part.cut}<del
							class="rounded-[0.25rem] bg-[color-mix(in_srgb,var(--color-error)_18%,transparent)] [text-decoration-color:color-mix(in_srgb,var(--color-error)_72%,var(--ink))]"
							>{part.text}</del
						>{:else}{part.text}{/if}
				{/each}
			</p>
		{/if}
	</div>
</details>
