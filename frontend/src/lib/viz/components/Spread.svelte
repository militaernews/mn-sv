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
	<section class="border-t border-line pt-4" aria-labelledby="viz-spread">
		<h3 id="viz-spread" class="text-base font-extrabold text-strong">{m.vizSpread()}</h3>
		{#if viewer.loaded && !allowed}
			<p class="mt-1 text-sm leading-[1.5] text-muted">
				{m.vizSpreadPass()}
				<a class="font-bold text-accent underline underline-offset-[0.2em]" href="/pricing"
					>{m.navPricing()}</a
				>
			</p>
		{:else if loading || !viewer.loaded}
			<div class="wait mt-[0.6rem] grid gap-2" role="status" aria-label={m.vizSearching()}>
				{#each [0, 1, 2] as row (row)}<span
						class="block h-[2.6rem] rounded-[0.7rem] bg-page-2 motion-safe:animate-[breathe_1.2s_ease-in-out_infinite_alternate]"
					></span>{/each}
			</div>
		{:else if posts === null}
			<p class="mt-1 text-sm leading-[1.5] text-muted">
				{m.vizDown()}
				<button
					type="button"
					class="font-bold text-accent underline underline-offset-[0.2em]"
					onclick={() => attempt++}>{m.errorRetry()}</button
				>
			</p>
		{:else if posts.length < 2}
			<p class="mt-1 text-sm leading-[1.5] text-muted">{m.vizSpreadNone()}</p>
		{:else}
			<ol class="mt-[0.4rem]">
				{#each posts as post, index (`${post.channel_id}/${post.message_id}`)}
					{const later = $derived(at(post) - start)}
					<li
						class="motion-safe:animate-[arrive_220ms_ease-out_both] motion-safe:[animation-delay:min(calc(var(--i)*40ms),400ms)]"
						style:--i={index}
					>
						<a
							class="grid min-h-[3.25rem] grid-cols-[auto_minmax(0,1.5fr)_minmax(2.5rem,1fr)_4.4rem] items-center gap-[0.65rem] rounded-[0.7rem] px-[0.4rem] py-[0.3rem] transition-colors duration-150 hover:bg-page-2"
							href={messageUrl(post)}
							target="_blank"
							rel="noopener noreferrer"
						>
							<ChannelAvatar
								name={channelName(post)}
								username={post.channel_username}
								avatarUrl={post.channel_avatar}
								size="xs"
							/>
							<span class="who grid min-w-0">
								<strong class="truncate text-sm text-strong">{channelName(post)}</strong>
								<small class="truncate text-xs text-muted">
									{formatDateTime(post.posted_at)}{post.is_backup_channel
										? ` · ${m.vizBackup()}`
										: ''}
								</small>
							</span>
							<span class="line relative mx-[0.35rem] h-px bg-line" aria-hidden="true">
								<i
									class={[
										'absolute top-1/2 size-[0.65rem] rounded-full border-2 border-accent [translate:-50%_-50%]',
										!index && 'first bg-accent',
										index && 'bg-card'
									]}
									style:left="{(place(later) / furthest) * 100}%"
								></i>
							</span>
							<span class="later text-right text-[0.8rem] tabular-nums text-ink"
								>{index ? `+${span(later, locale)}` : m.vizFirst()}</span
							>
						</a>
					</li>
				{/each}
			</ol>
		{/if}
	</section>
{/if}

<style>
	@keyframes -global-arrive {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
	}
	@keyframes -global-breathe {
		to {
			opacity: 0.45;
		}
	}
</style>
