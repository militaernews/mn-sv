<script lang="ts">
	/** Every channel that posted a picture, with how long each took after the first. */
	import { onMount } from 'svelte';
	import { span } from '#lib/convert/time.js';
	import { formatDateTime } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import ChannelAvatar from '#lib/newsmix/components/ChannelAvatar.svelte';
	import { viewer } from '#lib/viewer.svelte.js';
	import { fetchHistory, type Sighting } from '../history.js';
	import { channelName } from '../names.js';
	import { messageUrl } from '../SearchHit.js';

	let { item }: { item: number | undefined } = $props();

	const locale = $derived(localeState.value);
	const allowed = $derived(viewer.can('history'));
	onMount(() => void viewer.ensure());

	let posts = $state.raw<Sighting[] | null>([]);
	let loading = $state(false);
	let attempt = $state(0);
	$effect(() => {
		void attempt;
		if (!allowed || !item) return;
		let current = true;
		loading = true;
		void fetchHistory(item).then((answer) => {
			if (!current) return;
			posts = answer;
			loading = false;
		});
		return () => {
			current = false;
		};
	});

	const at = (post: Sighting) => Date.parse(post.posted_at) / 1000;
	const start = $derived(posts?.length ? at(posts[0]) : 0);
	/** Most reposts follow within hours and some after years, so the line is logarithmic. */
	const place = (seconds: number) => Math.log1p(Math.max(0, seconds) / 60);
	const furthest = $derived(posts?.length ? place(at(posts[posts.length - 1]) - start) || 1 : 1);
</script>

{#if item}
	<section aria-labelledby="viz-spread">
		<h3 id="viz-spread">{m.vizSpread()}</h3>
		{#if viewer.loaded && !allowed}
			<p>{m.vizSpreadPass()} <a href="/pricing">{m.navPricing()}</a></p>
		{:else if loading || !viewer.loaded}
			<div class="wait" role="status" aria-label={m.vizSearching()}>
				{#each [0, 1, 2] as row (row)}<span></span>{/each}
			</div>
		{:else if posts === null}
			<p>
				{m.vizDown()}
				<button type="button" onclick={() => attempt++}>{m.errorRetry()}</button>
			</p>
		{:else if posts.length < 2}
			<p>{m.vizSpreadNone()}</p>
		{:else}
			<ol>
				{#each posts as post, index (`${post.channel_id}/${post.message_id}`)}
					{const later = $derived(at(post) - start)}
					<li style:--i={index}>
						<a href={messageUrl(post)} target="_blank" rel="noopener noreferrer">
							<ChannelAvatar
								name={channelName(post)}
								username={post.channel_username}
								avatarUrl={post.channel_avatar}
								size="xs"
							/>
							<span class="who">
								<strong>{channelName(post)}</strong>
								<small>
									{formatDateTime(post.posted_at)}{post.is_backup_channel
										? ` · ${m.vizBackup()}`
										: ''}
								</small>
							</span>
							<span class="line" aria-hidden="true">
								<i class={{ first: !index }} style:left="{(place(later) / furthest) * 100}%"></i>
							</span>
							<span class="later">{index ? `+${span(later, locale)}` : m.vizFirst()}</span>
						</a>
					</li>
				{/each}
			</ol>
		{/if}
	</section>
{/if}

<style>
	section {
		border-top: 1px solid var(--line);
		padding-top: 1rem;
	}
	h3 {
		font-size: 1rem;
		font-weight: 800;
		color: var(--strong);
	}
	p {
		margin-top: 0.25rem;
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--muted);
	}
	p :is(a, button) {
		font-weight: 700;
		color: var(--accent);
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	ol {
		margin-top: 0.4rem;
	}
	li {
		animation: arrive 220ms ease-out both;
		animation-delay: min(calc(var(--i) * 40ms), 400ms);
	}
	li a {
		display: grid;
		min-height: 3.25rem;
		grid-template-columns: auto minmax(0, 1.5fr) minmax(2.5rem, 1fr) 4.4rem;
		align-items: center;
		gap: 0.65rem;
		border-radius: 0.7rem;
		padding: 0.3rem 0.4rem;
		transition: background-color 150ms;
	}
	li a:hover {
		background: var(--bg-2);
	}
	.who {
		display: grid;
		min-width: 0;
	}
	.who > * {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.who strong {
		font-size: 0.875rem;
		color: var(--strong);
	}
	.who small {
		font-size: 0.75rem;
		color: var(--muted);
	}
	.line {
		position: relative;
		height: 1px;
		margin-inline: 0.35rem;
		background: var(--line);
	}
	.line i {
		position: absolute;
		top: 50%;
		width: 0.65rem;
		height: 0.65rem;
		border: 2px solid var(--accent);
		border-radius: 999px;
		background: var(--card);
		translate: -50% -50%;
	}
	.line .first {
		background: var(--accent);
	}
	.later {
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
		text-align: right;
		color: var(--ink);
	}
	.wait {
		display: grid;
		gap: 0.5rem;
		margin-top: 0.6rem;
	}
	.wait span {
		height: 2.6rem;
		border-radius: 0.7rem;
		background: var(--bg-2);
		animation: breathe 1.2s ease-in-out infinite alternate;
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
	}
	@keyframes breathe {
		to {
			opacity: 0.45;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		li,
		.wait span {
			animation: none;
		}
	}
</style>
