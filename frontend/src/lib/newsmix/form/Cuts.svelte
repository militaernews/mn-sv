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

<p class="hint" id="nm-cuts-hint">{m.nmBloatsHint()}</p>
<div class="add">
	<!-- Leaving the field adds the text as well, so it cannot get lost on the way to the button. -->
	<input
		id="nm-cut"
		class="nm-input"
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
	<button type="button" class="nm-pill" onclick={add} disabled={!text.trim()}>
		<IconPlus class="size-4" aria-hidden="true" />{m.nmBloatsAdd()}
	</button>
</div>
{#if values.length}
	<ul>
		{#each values as value (value)}
			<li transition:slide={{ duration }}>
				<input type="hidden" name="bloats" {value} />
				<code>{value}</code>
				<button
					type="button"
					aria-label={m.nmCutRemove({ text: value })}
					onclick={() => (values = values.filter((other) => other !== value))}
				>
					<IconX class="size-4" aria-hidden="true" />
				</button>
			</li>
		{/each}
	</ul>
	<p class="rule" transition:slide={{ duration }}>
		<IconCircleAlert class="size-4" aria-hidden="true" />{m.nmCutRule()}
	</p>
{:else}
	<p class="hint">{m.nmBloatsEmpty()}</p>
{/if}

<details>
	<summary>{m.nmCutTry()}</summary>
	<textarea
		class="nm-input"
		rows="4"
		placeholder={m.nmCutTryPlaceholder()}
		aria-label={m.nmCutTryPlaceholder()}
		bind:value={post}></textarea>
	<div aria-live="polite">
		{#if result && !result.passes}
			<p class="rule"><IconCircleAlert class="size-4" aria-hidden="true" />{m.nmCutNone()}</p>
		{:else if result}
			<p class="stays">{m.nmCutStays()}</p>
			<p class="post">
				{#each result.parts as part, i (i)}
					{#if part.cut}<del>{part.text}</del>{:else}{part.text}{/if}
				{/each}
			</p>
		{/if}
	</div>
</details>

<style>
	.hint,
	.rule {
		font-size: 0.8rem;
		line-height: 1.45;
		color: var(--muted);
	}
	.hint + .add {
		margin-top: 0.6rem;
	}
	.add + .hint,
	.rule {
		margin-top: 0.6rem;
	}
	.rule {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-weight: 600;
		color: var(--ink);
	}
	.rule > :global(svg) {
		flex: none;
		color: color-mix(in srgb, var(--color-warning) 70%, var(--ink));
	}
	.add {
		display: flex;
		gap: 0.5rem;
	}
	.add > button {
		flex: none;
	}
	ul {
		margin-top: 0.6rem;
	}
	li {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		border-radius: 0.6rem;
		background: var(--code);
		padding-left: 0.75rem;
	}
	li + li {
		margin-top: 0.35rem;
	}
	code {
		min-width: 0;
		flex: 1;
		font-size: 0.85rem;
		overflow-wrap: anywhere;
		color: var(--ink);
	}
	li > button {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		flex: none;
		place-items: center;
		border-radius: 999px;
		color: var(--muted);
	}
	li > button:hover {
		color: color-mix(in srgb, var(--color-error) 72%, var(--ink));
	}
	details {
		margin-top: 0.75rem;
		border-top: 1px solid var(--line);
	}
	summary {
		display: flex;
		width: fit-content;
		min-height: 2.75rem;
		align-items: center;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		cursor: pointer;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	textarea {
		padding-block: 0.6rem;
		field-sizing: content;
		min-height: 6rem;
		max-height: 18rem;
	}
	.stays {
		margin-top: 0.6rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--muted);
	}
	.post {
		margin-top: 0.3rem;
		border-radius: 0.8rem;
		background: var(--code);
		padding: 0.65rem 0.85rem;
		font-size: 0.9rem;
		line-height: 1.5;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		color: var(--ink);
	}
	del {
		border-radius: 0.25rem;
		background: color-mix(in srgb, var(--color-error) 18%, transparent);
		text-decoration-color: color-mix(in srgb, var(--color-error) 72%, var(--ink));
	}
</style>
