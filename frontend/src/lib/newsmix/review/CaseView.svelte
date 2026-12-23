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
	<ul class="places">
		{#each list as { value, state } (value)}
			<li class={state}>
				{#if SIGNS[state]}<b aria-hidden="true">{SIGNS[state]}</b>{/if}
				{#if flag(value)}<span aria-hidden="true">{flag(value)}</span>{/if}
				<span>{country(value)}</span>
				{#if state !== 'stays'}<span class="sr-only">({STATES[state]()})</span>{/if}
			</li>
		{/each}
	</ul>
{/snippet}

{#snippet filters(list: ListChange[])}
	<ul class="filters">
		{#each list as { value, state } (value)}
			<li class={state}>
				{#if SIGNS[state]}<b aria-hidden="true">{SIGNS[state]}</b>{/if}
				<code>{value}</code>
				{#if state !== 'stays'}<span class="sr-only">({STATES[state]()})</span>{/if}
			</li>
		{/each}
	</ul>
{/snippet}

{#snippet value(field: string, text: string | null, empty: string)}
	{#if text}
		{const href = $derived(link(field, text))}
		{#if href}
			<a {href} target="_blank" rel="noopener noreferrer">
				{field === 'username' ? '@' : ''}{shown(field, text)}
				<IconArrowUpRight class="size-4" aria-hidden="true" />
			</a>
		{:else}
			{text}
		{/if}
	{:else}
		<span class="none">{empty}</span>
	{/if}
{/snippet}

<article>
	<header>
		<ChannelAvatar name={one.name} username={one.username} avatarUrl={one.avatar} size="lg" />
		<div class="who">
			<p class="kind">
				{#if one.kind === 'creation'}
					<IconPlus class="size-4" aria-hidden="true" />{m.nmKindCreation()}
				{:else}
					<IconPenLine class="size-4" aria-hidden="true" />{m.nmKindEdit()}
				{/if}
			</p>
			<h2 tabindex="-1" data-case>
				{#if one.kind === 'edit'}
					<a href="/newsmix/channel/{one.item.channelId}">{one.name}</a>
				{:else}
					{one.name}
				{/if}
			</h2>
			<p class="sub">
				{one.username ? `@${one.username}` : m.nmPrivate()}
				{#if region}· {regionName(region, locale)}{/if}
			</p>
			{#if one.sent}
				<p class="sub">
					<time datetime={new Date(one.sent).toISOString()} title={formatDateTime(one.sent)}>
						{one.submittedBy
							? m.nmDeskSentBy({ ago: ago(one.sent, Date.now(), locale), name: one.submittedBy })
							: m.nmDeskSent({ ago: ago(one.sent, Date.now(), locale) })}
					</time>
				</p>
			{/if}
		</div>
		{#if telegram}
			<a class="nm-pill is-small" href={telegram} target="_blank" rel="noopener noreferrer">
				{m.nmDeskCheck()}
				<IconArrowUpRight class="size-4" aria-hidden="true" />
			</a>
		{/if}
	</header>

	{#if known?.listed}
		<p class="warn">
			<IconCircleAlert class="size-5" aria-hidden="true" />
			<a href="/newsmix/channel/{known.listed.channelId}">
				{m.nmDeskListed({ name: known.listed.name })}
			</a>
		</p>
	{/if}
	{#if obstacle(one) === 'no-id'}
		<p class="warn"><IconCircleAlert class="size-5" aria-hidden="true" />{m.nmDeskNoId()}</p>
	{/if}

	{#if one.kind === 'edit'}
		<h3>{m.nmDeskChanges()}</h3>
		{#each changes as change (change.field)}
			<section class="row" aria-label={FIELDS[change.field]()}>
				<h4>{FIELDS[change.field]()}</h4>
				{#if change.field === 'region'}
					{@render countries(listChange(change.from, change.to))}
					{#if change.from[0] && change.to[0] && change.from[0] !== change.to[0]}
						<p class="note">
							{m.nmDeskMain({ from: country(change.from[0]), to: country(change.to[0]) })}
						</p>
					{/if}
				{:else if change.field === 'filters'}
					{#if change.to.length || change.from?.length}
						{@render filters(listChange(change.from ?? change.to, change.to))}
					{/if}
					{#if !change.to.length}<p class="note">{m.nmBloatsCleared()}</p>{/if}
					{#if !change.from}<p class="note">{m.nmDeskFiltersUnknown()}</p>{/if}
					<!-- The first text is more than a cut: posts without it are no longer passed on. -->
					{#if change.from?.length === 0}<p class="note">{m.nmCutRule()}</p>{/if}
				{:else if change.field === 'picture'}
					<div class="pictures">
						<figure>
							<ChannelAvatar
								name={one.name}
								username={one.username}
								avatarUrl={change.from}
								size="lg"
							/>
							<figcaption>{m.nmDeskNow()}</figcaption>
						</figure>
						<figure>
							<ChannelAvatar name={one.name} avatarUrl={change.to} size="lg" />
							<figcaption>{m.nmDeskSuggested()}</figcaption>
						</figure>
					</div>
				{:else}
					{const parts = $derived(textChange(change.from ?? '', change.to))}
					<dl class="versions">
						<div>
							<dt>{m.nmDeskNow()}</dt>
							<dd>
								{#if change.field === 'name' && change.from}
									{parts.head}{#if parts.gone}<del>{parts.gone}</del>{/if}{parts.tail}
								{:else}
									{@render value(change.field, change.from, m.nmNotSet())}
								{/if}
							</dd>
						</div>
						<div class="after">
							<dt>{m.nmDeskSuggested()}</dt>
							<dd>
								{#if change.field === 'name'}
									{parts.head}{#if parts.come}<ins>{parts.come}</ins>{/if}{parts.tail}
								{:else}
									{@render value(change.field, change.to, m.nmDeskEmptied())}
								{/if}
							</dd>
						</div>
					</dl>
				{/if}
			</section>
		{:else}
			<p class="note">{m.nmReviewNoChanges()}</p>
		{/each}
	{:else}
		<h3>{m.nmDeskDetails()}</h3>
		<dl class="facts">
			<div>
				<dt>{m.nmFieldRegion()}</dt>
				<dd>{@render countries(listChange(regionCodes(region), regionCodes(region)))}</dd>
			</div>
			<div>
				<dt>{m.nmFieldChannelId()}</dt>
				<dd>{one.item.channelId ?? m.nmNotSet()}</dd>
			</div>
			{#if one.item.invite}
				<div>
					<dt>{m.nmFieldInvite()}</dt>
					<dd>{@render value('invite', one.item.invite, m.nmNotSet())}</dd>
				</div>
			{/if}
			{#if one.item.bloats.length}
				<div class="wide">
					<dt>{m.nmFieldBloats()}</dt>
					<dd>
						{@render filters(listChange(one.item.bloats, one.item.bloats))}
						<p class="note">{m.nmCutRule()}</p>
					</dd>
				</div>
			{/if}
		</dl>
		{#if known}
			<h3>{m.nmDeskKnown()}</h3>
			{#if known.citedBy}
				<p class="say">
					{m.nmDeskCited({ channels: n(known.citedBy), times: n(known.citations) })}
				</p>
				<ul class="most">
					{#each known.most as channel (channel.channelId)}
						<li>
							<a class="nm-pill is-small" href="/newsmix/channel/{channel.channelId}">
								{channel.name} <span>{n(channel.times)}</span>
							</a>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="say">{m.nmDeskNotCited()}</p>
			{/if}
		{/if}
	{/if}
</article>

<style>
	article {
		--plus: color-mix(in srgb, var(--color-success) 62%, var(--ink));
		--minus: color-mix(in srgb, var(--color-error) 72%, var(--ink));
		min-width: 0;
	}
	header {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: start;
		gap: 0.4rem 0.9rem;
	}
	header > a {
		grid-column: 1 / -1;
		justify-self: start;
		margin-top: 0.4rem;
	}
	.who {
		min-width: 0;
		line-height: 1.4;
	}
	.kind {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--accent);
	}
	h2 {
		font-size: 1.3rem;
		font-weight: 800;
		line-height: 1.25;
		overflow-wrap: anywhere;
		color: var(--strong);
		outline: none;
	}
	/* The links in here are easy to hit without taking up the room for it. */
	h2 a {
		display: inline-block;
		margin-block: -0.6rem;
		padding-block: 0.6rem;
		text-decoration: underline transparent;
		text-underline-offset: 0.2em;
		transition: text-decoration-color 150ms ease;
	}
	h2 a:hover {
		text-decoration-color: currentColor;
	}
	.sub {
		font-size: 0.875rem;
		overflow-wrap: anywhere;
		color: var(--muted);
	}
	.warn {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin-top: 0.9rem;
		border: 1px solid color-mix(in srgb, var(--color-warning) 55%, transparent);
		border-radius: 0.9rem;
		background: color-mix(in srgb, var(--color-warning) 13%, transparent);
		padding: 0 0.85rem;
		min-height: 2.9rem;
		font-size: 0.9rem;
		font-weight: 600;
		line-height: 1.4;
		color: var(--ink);
	}
	.warn > :global(svg) {
		flex: none;
	}
	.warn a {
		padding-block: 0.75rem;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	h3 {
		margin-top: 1.4rem;
		font-size: 0.95rem;
		font-weight: 800;
		color: var(--strong);
	}
	.row {
		margin-top: 0.7rem;
		border-top: 1px solid var(--line);
		padding-top: 0.75rem;
	}
	h4,
	dt,
	figcaption {
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--muted);
	}
	.note {
		margin-top: 0.4rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.say {
		margin-top: 0.3rem;
		font-size: 0.9375rem;
		line-height: 1.5;
		color: var(--ink);
	}
	.versions {
		display: grid;
		gap: 0.5rem;
		margin-top: 0.5rem;
	}
	.versions > div {
		min-width: 0;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		padding: 0.5rem 0.75rem 0.6rem;
	}
	.versions .after {
		border-color: color-mix(in srgb, var(--accent) 55%, var(--line));
		background: var(--accent-soft);
	}
	dd {
		overflow-wrap: anywhere;
		font-weight: 600;
		color: var(--ink);
	}
	dd a {
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
		min-height: 2.75rem;
		margin-block: -0.5rem;
		color: var(--strong);
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	dd a > :global(svg) {
		flex: none;
	}
	.none {
		font-weight: 500;
		color: var(--muted);
	}
	del,
	ins {
		border-radius: 0.3rem;
		padding-inline: 0.15em;
		white-space: pre-wrap;
	}
	del {
		background: color-mix(in srgb, var(--color-error) 16%, transparent);
		text-decoration-color: var(--minus);
	}
	ins {
		background: color-mix(in srgb, var(--color-success) 24%, transparent);
		text-decoration: none;
		box-shadow: inset 0 -2px 0 var(--plus);
	}
	.places,
	.most {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin-top: 0.4rem;
	}
	.most {
		margin-top: 0.7rem;
	}
	.most span {
		font-weight: 500;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.places li {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0.2rem 0.75rem;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink);
	}
	.filters {
		display: grid;
		gap: 0.35rem;
		margin-top: 0.4rem;
	}
	.filters li {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		border: 1px solid transparent;
		border-radius: 0.6rem;
		background: var(--code);
		padding: 0.35rem 0.65rem;
	}
	.filters code {
		min-width: 0;
		font-size: 0.85rem;
		font-weight: 500;
		overflow-wrap: anywhere;
		color: var(--ink);
	}
	li.new {
		border-color: color-mix(in srgb, var(--color-success) 60%, transparent);
		background: color-mix(in srgb, var(--color-success) 16%, transparent);
	}
	li.gone {
		border-color: color-mix(in srgb, var(--color-error) 50%, transparent);
		background: color-mix(in srgb, var(--color-error) 11%, transparent);
	}
	li.new b {
		color: var(--plus);
	}
	li.gone b {
		color: var(--minus);
	}
	li.gone > :is(span:not(.sr-only), code) {
		text-decoration: line-through;
	}
	.facts {
		display: grid;
		gap: 0.75rem 1.5rem;
		margin-top: 0.5rem;
	}
	.facts > div {
		min-width: 0;
	}
	.pictures {
		display: flex;
		gap: 1.5rem;
		margin-top: 0.5rem;
	}
	figure {
		display: grid;
		justify-items: center;
		gap: 0.3rem;
	}
	@media (width >= 40rem) {
		.versions,
		.facts {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.wide {
			grid-column: 1 / -1;
		}
		header {
			grid-template-columns: auto minmax(0, 1fr) auto;
		}
		header > a {
			grid-column: auto;
			margin-top: 0;
		}
	}
</style>
