<script lang="ts">
	/** The tools behind a pass. They light up one after the other when it arrives. */
	import type { Snippet } from 'svelte';
	import IconLock from '~icons/lucide/lock';
	import { contentLang, localeState } from '#lib/locale.svelte.js';
	import { TOOL_NEEDS } from '#lib/pricing/needs.js';

	interface Props {
		title: string;
		open: boolean;
		/** What comes with them. */
		children?: Snippet;
	}
	let { title, open, children }: Props = $props();

	const lang = $derived(contentLang(localeState.value));
	const tools = TOOL_NEEDS.flatMap(({ tool }) => tool ?? []);
</script>

<section aria-labelledby="unlocks-title">
	<h2 id="unlocks-title" class="font-extrabold text-strong">{title}</h2>
	<ul class="-mx-1 mt-[0.625rem] grid grid-cols-3 gap-[0.4rem]">
		{#each tools as tool, index (tool.id)}
			<li style:--i={index}>
				<!-- Without an address it is no link, but stays the same element, so it can light up. -->
				<a
					href={open ? tool.href : undefined}
					class={[
						'grid justify-items-center gap-[0.4rem] rounded-[0.9rem] px-1 py-[0.6rem] text-center text-sm font-bold transition-colors duration-150',
						open ? 'text-strong hover:bg-card' : 'text-muted'
					]}
				>
					<span class="relative size-12">
						<img
							src={tool.image}
							alt=""
							width="48"
							height="48"
							class={[
								'size-full [transition-property:opacity,filter,transform] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] delay-[calc(var(--i)*70ms)] motion-reduce:transition-none',
								open
									? 'opacity-100 [filter:none] [transform:none]'
									: 'opacity-50 grayscale [transform:scale(0.92)]'
							]}
						/>
						<span
							class={[
								'absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full border border-line bg-card [transition-property:opacity,transform] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] delay-[calc(var(--i)*70ms)] motion-reduce:transition-none',
								open ? '[transform:scale(0.4)] opacity-0' : '[transform:none] opacity-100'
							]}
						>
							<IconLock class="size-3.5" aria-hidden="true" />
						</span>
					</span>
					{tool.text[lang].name}
				</a>
			</li>
		{/each}
	</ul>
	{@render children?.()}
</section>
