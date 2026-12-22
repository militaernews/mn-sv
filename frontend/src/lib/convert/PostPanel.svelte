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
			<p class="which">{m.convPostWhich()}</p>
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
			<div class="bits" aria-hidden="true">
				{#each bits.time as bit, index (index)}
					<i class="is-time" style:animation-delay="{index * 9}ms">{bit}</i>
				{/each}
				{#each bits.rest as bit, index (index)}
					<i style:animation-delay="{(bits.time.length + index) * 9}ms">{bit}</i>
				{/each}
			</div>
		{/key}
		<figcaption>{m.convPostBits({ count: bits.time.length })}</figcaption>
	</figure>
	<ResultRows {rows} />
	<p class="hint">{m.convPostCaveat()}</p>
	{#if link}
		<a class="open" href={link} target="_blank" rel="noopener noreferrer">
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
		<p class="which">{m.convPostWorks()}</p>
		<ul class="platforms">
			{#each Object.entries(PLATFORMS) as [id, { label }] (id)}<li>{label}</li>{/each}
		</ul>
	</div>
{/if}

<style>
	.which {
		margin-bottom: 0.6rem;
		font-size: 0.95rem;
		font-weight: 700;
		color: var(--strong);
	}
	.bits {
		display: flex;
		flex-wrap: wrap;
		gap: 2px;
	}
	i {
		display: grid;
		width: 0.95rem;
		height: 1.5rem;
		place-items: center;
		border-radius: 0.25rem;
		background: var(--bg-2);
		font-family: ui-monospace, monospace;
		font-size: 0.75rem;
		font-style: normal;
		color: var(--muted);
	}
	.is-time {
		background: var(--accent);
		color: var(--accent-ink);
	}
	figcaption,
	.hint {
		font-size: 0.875rem;
		color: var(--muted);
	}
	figcaption {
		margin-top: 0.5rem;
	}
	.open {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		justify-self: start;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 1.1rem;
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	.open:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.platforms {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.platforms li {
		border: 1px solid var(--line);
		border-radius: 0.6rem;
		padding: 0.3rem 0.7rem;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--muted);
	}
	@media (prefers-reduced-motion: no-preference) {
		i {
			animation: flip 220ms ease-out backwards;
		}
	}
	@keyframes flip {
		from {
			opacity: 0;
			transform: translateY(-5px);
		}
	}
</style>
