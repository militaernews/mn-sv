<script lang="ts">
	/** When a post was created, read from its ID alone. */
	import IconOpen from '~icons/lucide/external-link';
	import FilterChips from '../FilterChips.svelte';
	import { localeState } from '../locale.svelte.js';
	import { m } from '../paraglide/messages.js';
	import Answer from './Answer.svelte';
	import CompareField from './CompareField.svelte';
	import ResultRows from './ResultRows.svelte';
	import { offsetAt, offsetText } from './cities.js';
	import { spanText } from './duration.js';
	import { cleanLink } from './links.js';
	import { bitsOf, PLATFORMS, readPosts, type Platform } from './postId.js';
	import { ago, localStamp, utcStamp, utcText } from './time.js';

	let {
		text = $bindable(),
		other = $bindable(),
		at = $bindable(),
		now
	}: {
		text: string;
		other: string;
		/** The platform a bare ID is read as. */
		at: string;
		now: number;
	} = $props();

	const posts = $derived(readPosts(text, now));
	const post = $derived(posts.find(({ platform }) => platform === at) ?? posts[0]);
	const others = $derived(readPosts(other, now));
	const second = $derived(others.find(({ platform }) => platform === post?.platform) ?? others[0]);

	const bits = $derived(post && bitsOf(post));
	const link = $derived(text.includes('/') ? cleanLink(text)?.url : undefined);
	const rows = $derived(
		post
			? [
					{ id: 'utc', label: m.convPosted(), value: utcText(post.ms) },
					{
						id: 'local',
						label: m.convYourTime(),
						value: `${localStamp(post.ms)} (${offsetText(offsetAt(post.ms))})`
					},
					{ id: 'unix', label: m.convUnixMs(), value: String(post.ms) },
					{ id: 'id', label: m.convKindPostId(), value: post.id }
				]
			: []
	);
	const gap = $derived(post && second ? second.ms - post.ms : 0);
	const weekday = (ms: number) =>
		new Intl.DateTimeFormat(localeState.value, { weekday: 'long', timeZone: 'UTC' }).format(ms);
</script>

{#if post && bits}
	{#if posts.length > 1}
		<div>
			<p class="mb-[0.6rem] text-[0.95rem] font-bold text-strong">{m.convPostWhich()}</p>
			<FilterChips
				small
				label={m.convPostWhich()}
				value={post.platform}
				options={posts.map(({ platform }) => ({
					id: platform,
					label: PLATFORMS[platform].label
				}))}
				onpick={(platform: Platform) => (at = platform)}
			/>
		</div>
	{/if}
	<Answer
		big={utcStamp(post.ms)}
		unit="UTC"
		note="{weekday(post.ms)} · {ago(post.ms, now, localeState.value)}"
	/>
	<figure>
		{#key post.id + post.platform}
			<div class="flex flex-wrap gap-[2px]" aria-hidden="true">
				{#each bits.time as bit, index (index)}
					<i
						class="grid h-6 w-[0.95rem] place-items-center rounded-[0.25rem] bg-accent text-xs text-accent-ink not-italic [font-family:ui-monospace,monospace] motion-safe:animate-[post-flip_220ms_ease-out_backwards]"
						style:animation-delay="{index * 9}ms">{bit}</i
					>
				{/each}
				{#each bits.rest as bit, index (index)}
					<i
						class="grid h-6 w-[0.95rem] place-items-center rounded-[0.25rem] bg-page-2 text-xs text-muted not-italic [font-family:ui-monospace,monospace] motion-safe:animate-[post-flip_220ms_ease-out_backwards]"
						style:animation-delay="{(bits.time.length + index) * 9}ms">{bit}</i
					>
				{/each}
			</div>
		{/key}
		<figcaption class="mt-2 text-sm text-muted">
			{m.convPostBits({ count: bits.time.length })}
		</figcaption>
	</figure>
	<ResultRows {rows} />
	<p class="text-sm text-muted">{m.convPostCaveat()}</p>
	{#if link}
		<a
			class="inline-flex min-h-11 items-center gap-2 justify-self-start rounded-full border border-line px-[1.1rem] text-[0.9rem] font-bold text-strong transition-[border-color] duration-150 hover:border-accent hover:text-accent motion-reduce:transition-none"
			href={link}
			target="_blank"
			rel="noopener noreferrer"
		>
			<IconOpen class="size-4" aria-hidden="true" />
			{m.convPostOpen()}
		</a>
	{/if}
	<CompareField
		bind:value={other}
		label={m.convComparePost()}
		readable={second !== undefined}
		onswap={() => ([text, other] = [other, text])}
	>
		{#if gap}
			<Answer
				big={spanText(gap / 1000, localeState.value)}
				note={gap > 0 ? m.convOlderFirst() : m.convOlderSecond()}
			/>
		{:else}
			<Answer big={m.convApartSame()} />
		{/if}
	</CompareField>
{:else}
	<div>
		<p class="mb-[0.6rem] text-[0.95rem] font-bold text-strong">{m.convPostWorks()}</p>
		<ul class="flex flex-wrap gap-2">
			{#each Object.entries(PLATFORMS) as [id, { label }] (id)}<li
					class="rounded-[0.6rem] border border-line px-[0.7rem] py-[0.3rem] text-[0.9rem] font-semibold text-muted"
				>
					{label}
				</li>{/each}
		</ul>
	</div>
{/if}

<style>
	@keyframes -global-post-flip {
		from {
			opacity: 0;
			transform: translateY(-5px);
		}
	}
</style>
