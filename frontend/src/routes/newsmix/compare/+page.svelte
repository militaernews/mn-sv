<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import IconDices from '~icons/lucide/dices';
	import IconLink from '~icons/lucide/link';
	import IconLock from '~icons/lucide/lock';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import ChannelAvatar from '#lib/newsmix/components/ChannelAvatar.svelte';
	import VersusBoard from '#lib/newsmix/components/VersusBoard.svelte';
	import VersusHistory from '#lib/newsmix/components/VersusHistory.svelte';
	import VersusIdeas from '#lib/newsmix/components/VersusIdeas.svelte';
	import VersusLinks from '#lib/newsmix/components/VersusLinks.svelte';
	import VersusPicker from '#lib/newsmix/components/VersusPicker.svelte';
	import { displayName } from '#lib/newsmix/names.js';
	import { favorites } from '#lib/newsmix/stores/favorites.svelte.js';
	import { pair } from '#lib/newsmix/stores/pair.svelte.js';
	import { pageKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import { copyText } from '#lib/toast.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Picking in the lists ends here.
	onMount(() => pair.stop());

	const nameOf = (channel: { name: string; username: string | null; language: string | null }) =>
		displayName(channel.name, channel.username, channel.language);
	const a = $derived(data.a ? String(data.a.channelId) : '');
	const b = $derived(data.b ? String(data.b.channelId) : '');
	const picked = $derived(data.a && data.b ? { a: data.a, b: data.b } : null);
	/** The only side somebody picked. */
	const single = $derived(picked ? null : (data.a ?? data.b));
	const busy = $derived(navigating.to?.url.pathname === page.url.pathname);

	/** Both sides live in the address, so a comparison can be shared. */
	function address(first: string | number, second: string | number): string {
		const params = new URLSearchParams();
		if (first) params.set('a', String(first));
		if (second) params.set('b', String(second));
		return params.size ? `/newsmix/compare?${params}` : '/newsmix/compare';
	}
	const fill = (channelId: number | string) => (a ? address(a, channelId) : address(channelId, b));
	function show(first: string | number, second: string | number) {
		void goto(address(first, second), { replace: true, reset: false });
	}

	/** Two channels of one country, or one for the empty side. Silent ones are left out. */
	function draw() {
		const awake = data.options.filter((option) => !option.quiet && option.region);
		const any = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
		const first = single ?? any(awake);
		if (!first) return;
		const region = data.options.find((option) => option.channelId === first.channelId)?.region;
		const others = awake.filter((option) => option.channelId !== first.channelId);
		const near = others.filter((option) => option.region === region);
		const second = any(near.length ? near : others);
		if (!second) return;
		if (single) void goto(fill(second.channelId), { replace: true, reset: false });
		else show(first.channelId, second.channelId);
	}

	/** Saved channels that fit an empty side. */
	const saved = $derived(
		picked
			? []
			: data.options
					.filter((option) => favorites.has(option.channelId))
					.filter((option) => option.channelId !== single?.channelId)
					.slice(0, 8)
	);

	$effect(() =>
		shortcuts.register([
			{ keys: ['R'], label: m.nmVersusRandom },
			{ keys: ['S'], label: m.nmCompareSwap }
		])
	);
	function onkeydown(event: KeyboardEvent) {
		const key = pageKey(event);
		if (key === 'r') draw();
		else if (key === 's' && (a || b)) show(b, a);
		else return;
		event.preventDefault();
	}

	const title = $derived(
		picked ? m.nmVersusTitle({ a: nameOf(picked.a), b: nameOf(picked.b) }) : m.nmCompareTitle()
	);
	const MORE = [
		m.nmVersusMoreResponse,
		m.nmVersusMoreLinks,
		m.nmVersusMoreChecks,
		m.nmVersusMoreHistory
	];
</script>

<svelte:window {onkeydown} />

<SeoHead {title} description={m.nmCompareText()} path="/newsmix/compare" />

<header>
	<div>
		<h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">{m.nmCompareTitle()}</h1>
		<p>{m.nmCompareText()}</p>
	</div>
	<button type="button" class="nm-pill" onclick={draw}>
		<IconDices class="size-4" aria-hidden="true" />
		{single ? m.nmVersusRandomOne() : m.nmVersusRandom()}
	</button>
</header>

<VersusPicker choices={data.options} {a} {b} onpick={(first, second) => show(first, second)} />

<div class={['stage', busy && 'busy']} aria-busy={busy}>
	{#if picked}
		<VersusBoard a={picked.a} b={picked.b} rows={data.rows}>
			<button
				type="button"
				class="nm-pill is-small share"
				onclick={() => copyText(page.url.href, m.nmLinkCopied(), m.toastCopyFailed())}
			>
				<IconLink class="size-4" aria-hidden="true" />{m.docsCopyLink()}
			</button>
		</VersusBoard>

		{#if data.links}
			<div class="pair">
				<VersusLinks a={picked.a} b={picked.b} links={data.links} />
				{#await data.history}
					<div class="waiting" aria-hidden="true"></div>
				{:then history}
					{#if history}
						{#key `${a}:${b}`}
							<VersusHistory
								a={history[0]}
								b={history[1]}
								names={{ a: nameOf(picked.a), b: nameOf(picked.b) }}
							/>
						{/key}
					{/if}
				{/await}
			</div>
		{/if}
		{#if !data.inside}
			<aside>
				<h2><IconLock class="size-4 shrink-0" aria-hidden="true" />{m.nmVersusMore()}</h2>
				<ul>
					{#each MORE as text (text)}<li>{text()}</li>{/each}
				</ul>
				<a href="/pricing" class="nm-pill is-strong">{m.navPricing()}</a>
			</aside>
		{/if}
	{:else}
		<p class="empty">{single ? m.nmVersusOneMore() : m.nmCompareEmpty()}</p>
		{#if saved.length}
			<section>
				<h2>{m.nmVersusYours()}</h2>
				<ul class="saved">
					{#each saved as option (option.channelId)}
						<li>
							<a
								class="nm-pill is-small"
								href={fill(option.channelId)}
								data-sveltekit-reset="false"
							>
								<ChannelAvatar name={nameOf(option)} username={option.username} size="xs" />
								<span>{nameOf(option)}</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
		<VersusIdeas
			picked={single}
			matches={data.matches}
			starts={data.starts}
			href={address}
			{fill}
		/>
	{/if}
</div>

<style>
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		justify-content: space-between;
		gap: 0.75rem 1.5rem;
		margin-bottom: 1.1rem;
	}
	header p {
		max-width: 60ch;
		margin-top: 0.25rem;
		font-size: 0.9rem;
		color: var(--muted);
	}
	.stage {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
		margin-top: 1.25rem;
		transition: opacity 150ms ease;
	}
	.busy {
		opacity: 0.55;
	}
	.stage :global(.share) {
		margin-top: 0.6rem;
	}
	.pair {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-items: start;
		gap: 1.25rem;
	}
	.waiting {
		min-height: 20rem;
		border-radius: 1.1rem;
		background: color-mix(in srgb, var(--muted) 12%, transparent);
	}
	h2 {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	aside {
		display: grid;
		justify-items: start;
		gap: 0.75rem;
		border: 1px dashed var(--line);
		border-radius: 1.1rem;
		padding: 1.1rem 1rem;
	}
	aside ul {
		display: grid;
		gap: 0.3rem;
		padding-left: 1.1rem;
		font-size: 0.925rem;
		list-style: disc;
	}
	.empty {
		border: 1px dashed var(--line);
		border-radius: 1.1rem;
		padding: 1.1rem 1rem;
		font-size: 0.95rem;
		text-align: center;
		color: var(--muted);
	}
	.saved {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin-top: 0.6rem;
	}
	.saved li {
		max-width: 100%;
	}
	.saved a {
		max-width: 100%;
		padding-left: 0.45rem;
	}
	.saved span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	@media (width >= 64rem) {
		.pair {
			grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.waiting {
			animation: breathe 1.4s ease-in-out infinite alternate;
		}
	}
	@keyframes breathe {
		to {
			opacity: 0.45;
		}
	}
</style>
