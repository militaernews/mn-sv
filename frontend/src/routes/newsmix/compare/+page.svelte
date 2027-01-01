<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import IconDices from '~icons/lucide/dices';
	import IconLink from '~icons/lucide/link';
	import IconLock from '~icons/lucide/lock';
	import EmptyState from '#lib/EmptyState.svelte';
	import PageHeader from '#lib/PageHeader.svelte';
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

<PageHeader title={m.nmCompareTitle()} lead={m.nmCompareText()}>
	<button
		type="button"
		class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 mt-4"
		onclick={draw}
	>
		<IconDices class="size-4" aria-hidden="true" />
		{single ? m.nmVersusRandomOne() : m.nmVersusRandom()}
	</button>
</PageHeader>

<VersusPicker choices={data.options} {a} {b} onpick={(first, second) => show(first, second)} />

<div
	class={[
		'grid grid-cols-[minmax(0,1fr)] gap-5 mt-5 transition-opacity duration-150 ease-[ease]',
		busy && 'opacity-55'
	]}
	aria-busy={busy}
>
	{#if picked}
		<VersusBoard a={picked.a} b={picked.b} rows={data.rows}>
			<button
				type="button"
				class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5 mt-[0.6rem]"
				onclick={() => copyText(page.url.href, m.nmLinkCopied(), m.toastCopyFailed())}
			>
				<IconLink class="size-4" aria-hidden="true" />{m.docsCopyLink()}
			</button>
		</VersusBoard>

		{#if data.links}
			<div
				class="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
			>
				<VersusLinks a={picked.a} b={picked.b} links={data.links} />
				{#await data.history}
					<div
						class="min-h-80 animate-pulse rounded-[0.6rem] bg-page-2 motion-reduce:animate-none"
						role="status"
					>
						<span class="sr-only">{m.geoLoading()}</span>
					</div>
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
			<aside
				class="grid justify-items-start gap-3 rounded-[1.1rem] border border-dashed border-line px-4 py-[1.1rem]"
			>
				<h2 class="flex items-center gap-2 text-[1.05rem] font-extrabold text-strong">
					<IconLock class="size-4 shrink-0" aria-hidden="true" />{m.nmVersusMore()}
				</h2>
				<ul class="grid list-disc gap-[0.3rem] pl-[1.1rem] text-[0.925rem]">
					{#each MORE as text (text)}<li>{text()}</li>{/each}
				</ul>
				<a
					href="/pricing"
					class="btn btn-primary h-auto min-h-11 flex-none rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					>{m.navPricing()}</a
				>
			</aside>
		{/if}
	{:else}
		<div>
			<EmptyState title={single ? m.nmVersusOneMore() : m.nmCompareEmpty()} />
		</div>
		{#if saved.length}
			<section>
				<h2 class="flex items-center gap-2 text-[1.05rem] font-extrabold text-strong">
					{m.nmVersusYours()}
				</h2>
				<ul class="mt-[0.6rem] flex flex-wrap gap-[0.4rem]">
					{#each saved as option (option.channelId)}
						<li class="max-w-full">
							<a
								class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5 max-w-full pl-[0.45rem]"
								href={fill(option.channelId)}
								data-sveltekit-reset="false"
							>
								<ChannelAvatar name={nameOf(option)} username={option.username} size="xs" />
								<span class="truncate">{nameOf(option)}</span>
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
