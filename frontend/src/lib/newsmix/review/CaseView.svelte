<script lang="ts">
	/** One suggestion with everything needed to decide about it: for a correction only what would
	 *  change, for a new channel what was sent in and how the followed channels use it. */
	import IconArrowUpRight from '~icons/lucide/arrow-up-right';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import IconPenLine from '~icons/lucide/pen-line';
	import IconPlus from '~icons/lucide/plus';
	import { ago } from '#lib/convert/time.js';
	import { formatDateTime } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import ChannelAvatar from '../components/ChannelAvatar.svelte';
	import { full } from '../format.js';
	import { codeToFlag, isCountryCode, regionCodes, regionName } from '../regions.js';
	import {
		changesOf,
		listChange,
		obstacle,
		telegramUrl,
		textChange,
		type Case,
		type ListChange
	} from './cases.js';

	let { one }: { one: Case } = $props();

	const locale = $derived(localeState.value);
	const n = (value: number) => full(value, locale);
	const country = (code: string) => regionName(code, locale) || code;
	const flag = (code: string) => (isCountryCode(code) ? codeToFlag(code) : '');

	const region = $derived(one.kind === 'creation' ? one.item.bias : one.item.current.bias);
	const invite = $derived(one.kind === 'creation' ? one.item.invite : one.item.current.invite);
	const telegram = $derived(telegramUrl(one.username, invite));
	const changes = $derived(one.kind === 'edit' ? changesOf(one.item) : []);
	const known = $derived(one.kind === 'creation' ? one.item.known : null);

	const FIELDS = {
		name: m.nmFieldName,
		username: m.nmFieldUsername,
		region: m.nmFieldRegion,
		invite: m.nmFieldInvite,
		picture: m.nmFieldAvatar,
		filters: m.nmFieldBloats
	};
	const STATES = { stays: m.nmDeskStays, new: m.nmDeskAdded, gone: m.nmDeskGone };
	const SIGNS = { stays: '', new: '+', gone: '−' };
	/** The version somebody would open to check it. */
	const link = (field: string, value: string) =>
		field === 'username'
			? telegramUrl(value, null)
			: field === 'invite'
				? telegramUrl(null, value)
				: null;
	const shown = (field: string, value: string) =>
		field === 'invite' ? (telegramUrl(null, value) ?? value) : value;
</script>

{#snippet countries(list: ListChange[])}
	<ul class="mt-[0.4rem] flex flex-wrap gap-[0.4rem]">
		{#each list as { value, state } (value)}
			<li
				class={[
					'inline-flex items-center gap-[0.4rem] rounded-full border px-3 py-[0.2rem] text-[0.9rem] font-semibold text-ink',
					state === 'new'
						? 'border-[color-mix(in_srgb,var(--color-success)_60%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_16%,transparent)]'
						: state === 'gone'
							? 'border-[color-mix(in_srgb,var(--color-error)_50%,transparent)] bg-[color-mix(in_srgb,var(--color-error)_11%,transparent)]'
							: 'border-line'
				]}
			>
				{#if SIGNS[state]}<b
						class={state === 'new'
							? 'text-[var(--plus)]'
							: state === 'gone'
								? 'text-[var(--minus)]'
								: ''}
						aria-hidden="true">{SIGNS[state]}</b
					>{/if}
				{#if flag(value)}<span
						class={state === 'gone' ? 'line-through' : undefined}
						aria-hidden="true">{flag(value)}</span
					>{/if}
				<span class={state === 'gone' ? 'line-through' : undefined}>{country(value)}</span>
				{#if state !== 'stays'}<span class="sr-only">({STATES[state]()})</span>{/if}
			</li>
		{/each}
	</ul>
{/snippet}

{#snippet filters(list: ListChange[])}
	<ul class="mt-[0.4rem] grid gap-[0.35rem]">
		{#each list as { value, state } (value)}
			<li
				class={[
					'flex items-baseline gap-2 rounded-[0.6rem] border px-[0.65rem] py-[0.35rem]',
					state === 'new'
						? 'border-[color-mix(in_srgb,var(--color-success)_60%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_16%,transparent)]'
						: state === 'gone'
							? 'border-[color-mix(in_srgb,var(--color-error)_50%,transparent)] bg-[color-mix(in_srgb,var(--color-error)_11%,transparent)]'
							: 'border-transparent bg-code'
				]}
			>
				{#if SIGNS[state]}<b
						class={state === 'new'
							? 'text-[var(--plus)]'
							: state === 'gone'
								? 'text-[var(--minus)]'
								: ''}
						aria-hidden="true">{SIGNS[state]}</b
					>{/if}
				<code
					class={[
						'min-w-0 text-[0.85rem] font-medium [overflow-wrap:anywhere] text-ink',
						state === 'gone' && 'line-through'
					]}>{value}</code
				>
				{#if state !== 'stays'}<span class="sr-only">({STATES[state]()})</span>{/if}
			</li>
		{/each}
	</ul>
{/snippet}

{#snippet value(field: string, text: string | null, empty: string)}
	{#if text}
		{const href = $derived(link(field, text))}
		{#if href}
			<a
				{href}
				target="_blank"
				rel="noopener noreferrer"
				class="-my-2 inline-flex min-h-11 items-center gap-[0.2rem] text-strong underline underline-offset-[0.2em]"
			>
				{field === 'username' ? '@' : ''}{shown(field, text)}
				<IconArrowUpRight class="size-4 shrink-0" aria-hidden="true" />
			</a>
		{:else}
			{text}
		{/if}
	{:else}
		<span class="font-medium text-muted">{empty}</span>
	{/if}
{/snippet}

<article
	class="min-w-0 [--plus:color-mix(in_srgb,var(--color-success)_62%,var(--ink))] [--minus:color-mix(in_srgb,var(--color-error)_72%,var(--ink))]"
>
	<header
		class="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-[0.9rem] gap-y-[0.4rem] sm:grid-cols-[auto_minmax(0,1fr)_auto]"
	>
		<ChannelAvatar name={one.name} username={one.username} avatarUrl={one.avatar} size="lg" />
		<div class="min-w-0 leading-[1.4]">
			<p class="flex items-center gap-[0.35rem] text-[0.8rem] font-bold text-accent">
				{#if one.kind === 'creation'}
					<IconPlus class="size-4" aria-hidden="true" />{m.nmKindCreation()}
				{:else}
					<IconPenLine class="size-4" aria-hidden="true" />{m.nmKindEdit()}
				{/if}
			</p>
			<h2
				tabindex="-1"
				data-case
				class="text-[1.3rem] font-extrabold leading-[1.25] outline-none [overflow-wrap:anywhere] text-strong"
			>
				{#if one.kind === 'edit'}
					<a
						href="/newsmix/channel/{one.item.channelId}"
						class="-my-[0.6rem] inline-block py-[0.6rem] underline decoration-transparent underline-offset-[0.2em] transition-[text-decoration-color] duration-150 ease-[ease] hover:decoration-current"
						>{one.name}</a
					>
				{:else}
					{one.name}
				{/if}
			</h2>
			<p class="text-sm [overflow-wrap:anywhere] text-muted">
				{one.username ? `@${one.username}` : m.nmPrivate()}
				{#if region}· {regionName(region, locale)}{/if}
			</p>
			{#if one.sent}
				<p class="text-sm [overflow-wrap:anywhere] text-muted">
					<time datetime={new Date(one.sent).toISOString()} title={formatDateTime(one.sent)}>
						{one.submittedBy
							? m.nmDeskSentBy({ ago: ago(one.sent, Date.now(), locale), name: one.submittedBy })
							: m.nmDeskSent({ ago: ago(one.sent, Date.now(), locale) })}
					</time>
				</p>
			{/if}
		</div>
		{#if telegram}
			<a
				class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5 col-span-full mt-[0.4rem] justify-self-start sm:col-auto sm:mt-0"
				href={telegram}
				target="_blank"
				rel="noopener noreferrer"
			>
				{m.nmDeskCheck()}
				<IconArrowUpRight class="size-4" aria-hidden="true" />
			</a>
		{/if}
	</header>

	{#if known?.listed}
		<p
			class="mt-[0.9rem] flex min-h-[2.9rem] items-center gap-[0.6rem] rounded-[0.9rem] border border-[color-mix(in_srgb,var(--color-warning)_55%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_13%,transparent)] px-[0.85rem] text-[0.9rem] font-semibold leading-[1.4] text-ink"
		>
			<IconCircleAlert class="size-5 shrink-0" aria-hidden="true" />
			<a
				class="py-3 underline underline-offset-[0.2em]"
				href="/newsmix/channel/{known.listed.channelId}"
			>
				{m.nmDeskListed({ name: known.listed.name })}
			</a>
		</p>
	{/if}
	{#if obstacle(one) === 'no-id'}
		<p
			class="mt-[0.9rem] flex min-h-[2.9rem] items-center gap-[0.6rem] rounded-[0.9rem] border border-[color-mix(in_srgb,var(--color-warning)_55%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_13%,transparent)] px-[0.85rem] text-[0.9rem] font-semibold leading-[1.4] text-ink"
		>
			<IconCircleAlert class="size-5 shrink-0" aria-hidden="true" />{m.nmDeskNoId()}
		</p>
	{/if}

	{#if one.kind === 'edit'}
		<h3 class="mt-[1.4rem] text-[0.95rem] font-extrabold text-strong">{m.nmDeskChanges()}</h3>
		{#each changes as change (change.field)}
			<section class="mt-[0.7rem] border-t border-line pt-3" aria-label={FIELDS[change.field]()}>
				<h4 class="text-[0.8rem] font-semibold text-muted">{FIELDS[change.field]()}</h4>
				{#if change.field === 'region'}
					{@render countries(listChange(change.from, change.to))}
					{#if change.from[0] && change.to[0] && change.from[0] !== change.to[0]}
						<p class="mt-[0.4rem] text-sm text-muted">
							{m.nmDeskMain({ from: country(change.from[0]), to: country(change.to[0]) })}
						</p>
					{/if}
				{:else if change.field === 'filters'}
					{#if change.to.length || change.from?.length}
						{@render filters(listChange(change.from ?? change.to, change.to))}
					{/if}
					{#if !change.to.length}<p class="mt-[0.4rem] text-sm text-muted">
							{m.nmBloatsCleared()}
						</p>{/if}
					{#if !change.from}<p class="mt-[0.4rem] text-sm text-muted">
							{m.nmDeskFiltersUnknown()}
						</p>{/if}
					<!-- The first text is more than a cut: posts without it are no longer passed on. -->
					{#if change.from?.length === 0}<p class="mt-[0.4rem] text-sm text-muted">
							{m.nmCutRule()}
						</p>{/if}
				{:else if change.field === 'picture'}
					<div class="mt-2 flex gap-6">
						<figure class="grid justify-items-center gap-[0.3rem]">
							<ChannelAvatar
								name={one.name}
								username={one.username}
								avatarUrl={change.from}
								size="lg"
							/>
							<figcaption class="text-[0.8rem] font-semibold text-muted">
								{m.nmDeskNow()}
							</figcaption>
						</figure>
						<figure class="grid justify-items-center gap-[0.3rem]">
							<ChannelAvatar name={one.name} avatarUrl={change.to} size="lg" />
							<figcaption class="text-[0.8rem] font-semibold text-muted">
								{m.nmDeskSuggested()}
							</figcaption>
						</figure>
					</div>
				{:else}
					{const parts = $derived(textChange(change.from ?? '', change.to))}
					<dl class="mt-2 grid gap-2 sm:grid-cols-2">
						<div class="min-w-0 rounded-[0.8rem] border border-line px-3 pb-[0.6rem] pt-2">
							<dt class="text-[0.8rem] font-semibold text-muted">{m.nmDeskNow()}</dt>
							<dd class="font-semibold text-ink [overflow-wrap:anywhere]">
								{#if change.field === 'name' && change.from}
									{parts.head}{#if parts.gone}<del
											class="whitespace-pre-wrap rounded-[0.3rem] px-[0.15em] bg-[color-mix(in_srgb,var(--color-error)_16%,transparent)] [text-decoration-color:var(--minus)]"
											>{parts.gone}</del
										>{/if}{parts.tail}
								{:else}
									{@render value(change.field, change.from, m.nmNotSet())}
								{/if}
							</dd>
						</div>
						<div
							class="min-w-0 rounded-[0.8rem] border border-[color-mix(in_srgb,var(--accent)_55%,var(--line))] bg-accent-soft px-3 pb-[0.6rem] pt-2"
						>
							<dt class="text-[0.8rem] font-semibold text-muted">{m.nmDeskSuggested()}</dt>
							<dd class="font-semibold text-ink [overflow-wrap:anywhere]">
								{#if change.field === 'name'}
									{parts.head}{#if parts.come}<ins
											class="whitespace-pre-wrap rounded-[0.3rem] px-[0.15em] bg-[color-mix(in_srgb,var(--color-success)_24%,transparent)] no-underline shadow-[inset_0_-2px_0_var(--plus)]"
											>{parts.come}</ins
										>{/if}{parts.tail}
								{:else}
									{@render value(change.field, change.to, m.nmDeskEmptied())}
								{/if}
							</dd>
						</div>
					</dl>
				{/if}
			</section>
		{:else}
			<p class="mt-[0.4rem] text-sm text-muted">{m.nmReviewNoChanges()}</p>
		{/each}
	{:else}
		<h3 class="mt-[1.4rem] text-[0.95rem] font-extrabold text-strong">{m.nmDeskDetails()}</h3>
		<dl class="mt-2 grid gap-x-6 gap-y-3 sm:grid-cols-2">
			<div class="min-w-0">
				<dt class="text-[0.8rem] font-semibold text-muted">{m.nmFieldRegion()}</dt>
				<dd class="font-semibold text-ink [overflow-wrap:anywhere]">
					{@render countries(listChange(regionCodes(region), regionCodes(region)))}
				</dd>
			</div>
			<div class="min-w-0">
				<dt class="text-[0.8rem] font-semibold text-muted">{m.nmFieldChannelId()}</dt>
				<dd class="font-semibold text-ink [overflow-wrap:anywhere]">
					{one.item.channelId ?? m.nmNotSet()}
				</dd>
			</div>
			{#if one.item.invite}
				<div class="min-w-0">
					<dt class="text-[0.8rem] font-semibold text-muted">{m.nmFieldInvite()}</dt>
					<dd class="font-semibold text-ink [overflow-wrap:anywhere]">
						{@render value('invite', one.item.invite, m.nmNotSet())}
					</dd>
				</div>
			{/if}
			{#if one.item.bloats.length}
				<div class="col-span-full min-w-0">
					<dt class="text-[0.8rem] font-semibold text-muted">{m.nmFieldBloats()}</dt>
					<dd class="font-semibold text-ink [overflow-wrap:anywhere]">
						{@render filters(listChange(one.item.bloats, one.item.bloats))}
						<p class="mt-[0.4rem] text-sm text-muted">{m.nmCutRule()}</p>
					</dd>
				</div>
			{/if}
		</dl>
		{#if known}
			<h3 class="mt-[1.4rem] text-[0.95rem] font-extrabold text-strong">{m.nmDeskKnown()}</h3>
			{#if known.citedBy}
				<p class="mt-[0.3rem] text-[0.9375rem] leading-normal text-ink">
					{m.nmDeskCited({ channels: n(known.citedBy), times: n(known.citations) })}
				</p>
				<ul class="mt-[0.7rem] flex flex-wrap gap-[0.4rem]">
					{#each known.most as channel (channel.channelId)}
						<li>
							<a
								class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5"
								href="/newsmix/channel/{channel.channelId}"
							>
								{channel.name}
								<span class="font-medium tabular-nums text-muted">{n(channel.times)}</span>
							</a>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="mt-[0.3rem] text-[0.9375rem] leading-normal text-ink">{m.nmDeskNotCited()}</p>
			{/if}
		{/if}
	{/if}
</article>
