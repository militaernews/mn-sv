<script lang="ts">
	/** The form for a channel, shared by "add" and "edit". Adding starts with whatever link is at hand
	 *  and what Newsmix knows about it; editing shows what would change. The names of the fields are
	 *  the contract with both form actions. */
	import { untrack } from 'svelte';
	import type { Action } from 'svelte/action';
	import { get, type Readable, type Writable } from 'svelte/store';
	import IconCheck from '~icons/lucide/check';
	import IconCircle from '~icons/lucide/circle';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import IconCircleCheck from '~icons/lucide/circle-check';
	import IconLoader from '~icons/lucide/loader-circle';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import SearchSelect from '#lib/SearchSelect.svelte';
	import { shortcuts } from '#lib/shortcuts.svelte.js';
	import { categoryLabel, isCategory } from '../analysis.js';
	import { reserveBar } from '../bar.js';
	import { cleanUsername, fullChannelId, readChannel, type ChannelHint } from '../channelForm.js';
	import ChannelRow from '../components/ChannelRow.svelte';
	import { parseBias, regionFlag, regionName } from '../regions.js';
	import type { ChannelSummary } from '../types.js';
	import Changes from './Changes.svelte';
	import Countries from './Countries.svelte';
	import Cuts from './Cuts.svelte';
	import Editorial from './Editorial.svelte';
	import Field from './Field.svelte';
	import Finder from './Finder.svelte';
	import Picture from './Picture.svelte';
	import { editedKeys } from './edits.js';
	import { reliabilityText } from './labels.js';
	import { fillIn, questionFor, takeOver } from './lookup.js';
	import type { Found, Identity, IdentityKey } from './lookup.js';
	import { Lookup } from './lookup.svelte.js';

	type Values = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
	interface Props {
		mode: 'new' | 'edit';
		canModerate: boolean;
		form: Writable<Values>;
		/** Array errors are nested as `{ _errors }`, the others are lists of texts. */
		errors: Writable<Record<string, unknown>>;
		submitting: Readable<boolean>;
		enhance: Action<HTMLFormElement>;
		action?: string;
		/** Why the last attempt failed, with a way on if there is one. */
		failure?: { text: string; href?: string; link?: string } | null;
		/** New: what is known about the channel the address names, and the fields filled from that. */
		first?: { found: Found; auto: IdentityKey[] } | null;
		/** Edit: the channel as the list shows it now. */
		channel?: ChannelSummary | null;
		currentAvatar?: string | null;
		/** Null when they, or the one of this channel, are not known: it stays as it is then. */
		destinations?: { channelId: number; name: string }[] | null;
		account?: string | null;
		suggestion?: { category: string | null; official: boolean | null } | null;
	}
	let {
		mode,
		canModerate,
		form,
		errors,
		submitting,
		enhance,
		action,
		failure = null,
		first = null,
		channel = null,
		currentAvatar = null,
		destinations = null,
		account = null,
		suggestion = null
	}: Props = $props();

	const locale = $derived(localeState.value);
	const admin = $derived(mode === 'edit' && canModerate);
	/** The stored channel, to compare with and to go back to. */
	// svelte-ignore state_referenced_locally
	const start: Values = structuredClone(get(form));

	const text = (key: string) => String($form[key] ?? '').trim();
	const isPrivate = $derived(!text('username'));
	const error = (key: string): string | undefined => {
		const value = $errors[key];
		const list = Array.isArray(value) ? value : (value as { _errors?: string[] })?._errors;
		return list?.[0];
	};
	const settle = (keys: readonly string[]) =>
		errors.update((all) =>
			Object.fromEntries(Object.entries(all).filter(([key]) => !keys.includes(key)))
		);

	// Finding the channel
	const lookup = new Lookup();
	/** One field for a link, a handle, an id or a name; starts with the channel of the address. */
	const named = cleanUsername(start.username);
	let find = $state(named ? `@${named}` : (start.channelId ?? ''));
	let taken: ChannelHint | null = readChannel(untrack(() => find));
	/** Filled in from an answer, until somebody edits it. */
	// svelte-ignore state_referenced_locally
	let auto = $state.raw<ReadonlySet<IdentityKey>>(new Set(first?.auto));
	/** Emptied by hand: not to be filled in again. */
	const emptied = new Set<IdentityKey>();
	const words = $derived(find.trim().length > 2 && !readChannel(find));
	const handle = $derived(cleanUsername(text('username')));
	const question = $derived(
		mode === 'new'
			? questionFor($form, words ? find : '', auto)
			: handle?.toLowerCase() === cleanUsername(start.username)?.toLowerCase()
				? ''
				: questionFor({ username: handle ?? '' })
	);
	// svelte-ignore state_referenced_locally
	if (first) {
		lookup.keep(question, first.found);
		lookup.found = first.found;
	}
	$effect(() => {
		const asked = question;
		let current = true;
		const timer = setTimeout(async () => {
			const found = await lookup.ask(asked);
			if (!current || mode !== 'new') return;
			const known = fillIn($form, auto, found && !found.own ? found.seen : null, emptied);
			auto = known.auto;
			put(known.next);
		}, 320);
		return () => {
			current = false;
			clearTimeout(timer);
		};
	});

	function put(next: Identity) {
		const keys = Object.keys(next);
		if (!keys.length) return;
		$form = { ...$form, ...next };
		settle(keys);
	}
	/** A field has a value of its own from now on, also when that is none. */
	function claim(key: IdentityKey) {
		if (auto.has(key)) auto = new Set([...auto].filter((other) => other !== key));
		if (text(key)) emptied.delete(key);
		else emptied.add(key);
	}
	/** The search field has another text: a link in it goes where it belongs. */
	function read() {
		const hint = readChannel(find);
		const next = takeOver($form, auto, hint, taken);
		taken = hint;
		auto = new Set([...auto].filter((key) => !(key in next)));
		emptied.clear();
		put(next);
	}
	/** So does a link that is put straight into one of the fields. */
	function sort(key: IdentityKey) {
		const hint = readChannel(text(key));
		if (!hint) return;
		const [target, value] = Object.entries(hint)[0] as [IdentityKey, string];
		if (target === key) put({ [key]: value });
		// The code of an invite link alone looks like a handle.
		else if (key !== 'invite' || /[/:@]/.test(text(key))) {
			put({ [key]: '', [target]: value });
			emptied.delete(key);
			claim(target);
		}
	}
	/** Empties the search for the next channel. */
	export function restart() {
		find = '';
		taken = null;
		auto = new Set();
		emptied.clear();
	}

	const listed = $derived(lookup.found?.listed ?? null);
	/** A handle can move on to another channel; the id tells the two apart. */
	const clash = $derived.by(() => {
		if (!listed) return null;
		const own = mode === 'edit' ? channel?.channelId : fullChannelId(text('channelId'));
		if (!own || String(own) === String(listed.channelId)) return null;
		return m.nmFormHandleTaken({ handle: `@${handle}`, name: listed.name });
	});
	const twice = $derived(mode === 'new' && listed !== null && !clash);

	// What is missing, and where
	const needs = $derived([
		...(mode === 'new'
			? [{ id: 'nm-channel-id', label: m.nmFieldChannelId(), done: text('channelId') !== '' }]
			: []),
		{ id: 'nm-name', label: m.nmFieldName(), done: text('channelName') !== '' },
		{
			id: isPrivate ? 'nm-invite' : 'nm-username',
			label: `${m.nmFieldUsername()} / ${m.nmFieldInvite()}`,
			done: !isPrivate || text('invite') !== ''
		},
		{ id: 'nm-region', label: m.nmFieldRegion(), done: text('bias') !== '' }
	]);
	const missing = $derived(needs.filter((need) => !need.done));
	function jump(id = '') {
		const field = document.getElementById(id);
		field?.scrollIntoView({ block: 'center' });
		field?.focus({ preventScroll: true });
	}

	// What would change
	let picture = $state<Picture>();
	let picked = $state<string | null>(null);
	const LABELS = {
		channelName: m.nmFieldName,
		username: m.nmFieldUsername,
		invite: m.nmFieldInvite,
		avatar: m.nmFieldAvatar,
		bias: m.nmFieldRegion,
		displayName: m.nmFieldDisplayName,
		category: m.nmCategory,
		official: m.nmOfficialField,
		description: m.nmFieldDescription,
		reliability: m.nmReliability,
		reliabilityNote: m.nmReliabilityReason,
		rating: m.nmRating,
		isActive: m.nmActive,
		isSpread: m.nmSpreadLong,
		destination: m.nmDestination,
		bloats: m.nmFieldBloats
	};
	type Key = keyof typeof LABELS;
	function reads(key: Key, values: Values): string {
		const value = values[key] ?? '';
		switch (key) {
			case 'bias':
				return `${regionFlag(value) ?? ''} ${regionName(value, locale)}`.trim();
			case 'category':
				return isCategory(value) ? categoryLabel(value) : m.nmAutomaticOption();
			case 'official':
				if (!value) return m.nmAutomaticOption();
				return value === 'yes' ? m.nmOfficial() : m.nmNotOfficial();
			case 'reliability':
				return reliabilityText(value);
			case 'isActive':
			case 'isSpread':
				return value ? m.nmYes() : m.nmNo();
			case 'destination':
				return destinations?.find((feed) => String(feed.channelId) === value)?.name ?? value;
			case 'avatar':
				return value ? m.nmFieldAvatar() : '';
			case 'bloats':
				return (values.bloats ?? []).join(' · ');
			default:
				return String(value);
		}
	}
	const edited = $derived(
		mode === 'edit'
			? editedKeys(
					start,
					{ ...$form, avatar: picked ?? $form.avatar },
					Object.keys(LABELS) as Key[]
				)
			: []
	);
	const changes = $derived(
		edited.map((key) => ({
			key,
			label: LABELS[key](),
			from: reads(key, start),
			to: key === 'avatar' && picked ? m.nmFormPictureNew() : reads(key, $form)
		}))
	);
	const unchanged = $derived(mode === 'edit' && !edited.length);
	function undo(keys: readonly string[]) {
		if (keys.includes('avatar')) picture?.clear();
		$form = {
			...$form,
			...structuredClone(Object.fromEntries(keys.map((key) => [key, start[key]])))
		};
		settle(keys);
	}

	/** The channel as the list would show it with these values. */
	const row = $derived.by((): ChannelSummary => {
		// Editors can give a channel another name; what members change is then not what is shown.
		const renamed = channel && channel.name !== start.channelName ? channel.name : '';
		const name = (admin ? text('displayName') : renamed) || text('channelName');
		return {
			language: null,
			posts: 0,
			subscribers: null,
			perDay: null,
			quietSince: null,
			cited: lookup.found?.citations ?? 0,
			...channel,
			// Not the real one: this copy must not take part in page transitions.
			channelId: 0,
			name: name || m.nmPreviewUnnamed(),
			username: handle,
			region: $form.bias || null,
			regions: parseBias($form.bias),
			avatar: picked ?? ($form.avatar ? currentAvatar : null),
			category: $form.category || suggestion?.category || channel?.category || null,
			official: $form.official
				? $form.official === 'yes'
				: (suggestion?.official ?? channel?.official ?? false)
		};
	});

	const send = $derived(
		mode === 'new'
			? canModerate
				? m.nmCreateChannel()
				: m.nmSubmitChannel()
			: canModerate
				? m.nmSaveChanges()
				: m.nmSubmitEdit()
	);
	$effect(() => shortcuts.register([{ keys: ['Ctrl', 'Enter'], label: () => send }]));
	const problems = $derived(
		['channelId', ...Object.keys(LABELS)].flatMap((key) => error(key) ?? []).join(' ')
	);
	/** What the bar with the button says: in full and, for a narrow screen, in a few words. `to` is
	 *  the place on the page where one can do something about it. */
	const summary = $derived.by((): { full: string; brief?: string; to?: string } => {
		if (twice) return { full: m.nmFindListed(), brief: m.nmBarListed(), to: 'nm-find-answer' };
		if (mode === 'new' && lookup.found?.own)
			return { full: m.nmFindOwn(), brief: m.nmBarOwn(), to: 'nm-find-answer' };
		if (missing.length)
			return {
				full: m.nmMissingFields({ fields: missing.map((need) => need.label).join(', ') }),
				brief: m.nmMissingFields({ fields: missing.length }),
				to: missing[0].id
			};
		if (unchanged) return { full: m.nmNoChanges() };
		if (mode === 'edit')
			return { full: m.nmFormChangeCount({ count: edited.length }), to: 'nm-changes' };
		if (canModerate) return { full: m.nmReadyToSave() };
		return { full: m.nmReviewNotice(), brief: m.nmReadyToSubmit() };
	});
</script>

{#snippet channelId()}
	<div>
		<Field
			id="nm-channel-id"
			label={m.nmFieldChannelId()}
			required
			error={error('channelId')}
			hint={m.nmFieldChannelIdHint()}
			auto={auto.has('channelId')}
		>
			<input
				id="nm-channel-id"
				name="channelId"
				class="nm-input is-code"
				autocomplete="off"
				placeholder="-1001234567890"
				aria-required="true"
				aria-invalid={Boolean(error('channelId'))}
				aria-describedby="nm-channel-id-about"
				bind:value={$form.channelId}
				oninput={() => claim('channelId')}
				onchange={() => sort('channelId')}
			/>
		</Field>
		<details class="help">
			<summary>{m.nmIdHelpToggle()}</summary>
			<ul>
				<li>{m.nmIdHelpPrivate()}</li>
				<li>{m.nmIdHelpPublic()}</li>
			</ul>
			<p>{m.nmIdHelpThen()}</p>
		</details>
	</div>
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (Ctrl+Enter from any field) -->
<form
	method="POST"
	{action}
	use:enhance
	enctype={mode === 'edit' ? 'multipart/form-data' : undefined}
	onkeydown={(event) => {
		if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.isComposing) {
			event.preventDefault();
			event.currentTarget.requestSubmit();
		}
	}}
>
	<div class="parts">
		{#if mode === 'new'}
			<div class="part">
				<Finder
					bind:text={find}
					{lookup}
					values={$form}
					{canModerate}
					{words}
					{clash}
					onread={read}
					onname={(name) => put({ channelName: name })}
				/>
			</div>
		{/if}

		<section class="part" aria-labelledby="nm-part-details">
			<h2 id="nm-part-details">{m.nmFormDetails()}</h2>
			<Field
				id="nm-name"
				label={m.nmFieldName()}
				required
				error={error('channelName')}
				auto={auto.has('channelName')}
			>
				<input
					id="nm-name"
					name="channelName"
					class="nm-input"
					autocomplete="off"
					aria-required="true"
					aria-invalid={Boolean(error('channelName'))}
					aria-describedby="nm-name-about"
					bind:value={$form.channelName}
					oninput={() => claim('channelName')}
				/>
			</Field>
			<div class="pair">
				{#if mode === 'new'}{@render channelId()}{/if}
				<Field
					id="nm-username"
					label={m.nmFieldUsername()}
					error={error('username') ?? clash ?? undefined}
					hint={m.nmFieldUsernameHint()}
					auto={auto.has('username')}
				>
					<div class="nm-input at">
						<span aria-hidden="true">@</span>
						<input
							id="nm-username"
							name="username"
							autocomplete="off"
							autocapitalize="none"
							autocorrect="off"
							spellcheck="false"
							aria-invalid={Boolean(error('username'))}
							aria-describedby="nm-username-about"
							bind:value={$form.username}
							oninput={() => claim('username')}
							onchange={() => sort('username')}
						/>
					</div>
				</Field>
				<Field
					id="nm-invite"
					label={m.nmFieldInvite()}
					required={isPrivate}
					error={error('invite')}
					hint={isPrivate ? m.nmFieldInviteRequired() : m.nmFieldInviteHint()}
				>
					<input
						id="nm-invite"
						name="invite"
						class="nm-input"
						autocomplete="off"
						autocapitalize="none"
						autocorrect="off"
						spellcheck="false"
						placeholder="https://t.me/+…"
						aria-required={isPrivate}
						aria-invalid={Boolean(error('invite'))}
						aria-describedby="nm-invite-about"
						bind:value={$form.invite}
						onchange={() => sort('invite')}
					/>
				</Field>
			</div>
			{#if mode === 'edit'}
				<div>
					<Picture
						bind:this={picture}
						name={row.name}
						{isPrivate}
						bind:stored={$form.avatar}
						storedUrl={currentAvatar}
						bind:picked
						canRemove={canModerate}
					/>
				</div>
			{/if}
		</section>

		<section class="part" aria-labelledby="nm-part-where">
			<h2 id="nm-part-where">{m.nmFormWhere()}</h2>
			<Field
				id="nm-region"
				label={m.nmFieldRegion()}
				required
				error={error('bias')}
				hint={m.nmFieldRegionMulti()}
			>
				<Countries
					id="nm-region"
					bind:value={$form.bias}
					invalid={Boolean(error('bias'))}
					describedby="nm-region-about"
					hints={lookup.found?.countries}
				/>
			</Field>
		</section>

		{#if admin}
			<section class="part" aria-labelledby="nm-part-shown">
				<h2 id="nm-part-shown">{m.nmFormShown()}</h2>
				<Editorial {form} {suggestion} />
			</section>
			<section class="part" aria-labelledby="nm-part-collect">
				<h2 id="nm-part-collect">{m.nmFormCollect()}</h2>
				<label class="switch">
					<input
						type="checkbox"
						role="switch"
						name="isActive"
						class="toggle"
						bind:checked={$form.isActive}
					/>
					<span>{m.nmActive()}<small>{m.nmFormActiveHint()}</small></span>
				</label>
				<label class="switch">
					<input
						type="checkbox"
						role="switch"
						name="isSpread"
						class="toggle"
						bind:checked={$form.isSpread}
					/>
					<span>{m.nmSpread()}<small>{m.nmFormSpreadHint()}</small></span>
				</label>
				<div class="pair">
					{#if destinations}
						<Field id="nm-destination" label={m.nmDestination()}>
							<SearchSelect
								id="nm-destination"
								name="destination"
								label={m.nmDestination()}
								options={destinations.map((feed) => ({
									value: String(feed.channelId),
									label: feed.name,
									hint: String(feed.channelId)
								}))}
								bind:value={$form.destination}
								placeholder={m.nmNone()}
							/>
						</Field>
					{:else}
						<div class="account">
							<strong>{m.nmDestination()}</strong>
							<p>{m.nmFormFeedUnknown()}</p>
						</div>
					{/if}
					<div class="account">
						<strong>{m.nmPostingAccount()}</strong>
						<p>{account ?? m.nmNone()}</p>
						<small>{m.nmPostingAccountHint()}</small>
					</div>
				</div>
			</section>
		{/if}

		<section class="part" aria-labelledby="nm-part-cuts">
			<h2 id="nm-part-cuts">{m.nmFieldBloats()}</h2>
			<div><Cuts bind:values={$form.bloats} /></div>
		</section>
	</div>

	<aside>
		<section aria-labelledby="nm-preview-title">
			<h2 id="nm-preview-title">{m.nmPreviewTitle()}</h2>
			<!-- A picture of the row: everything in it is in the form already. -->
			<div class="row" inert><ChannelRow channel={row} /></div>
		</section>
		{#if mode === 'edit'}
			<section id="nm-changes" tabindex="-1">
				<Changes list={changes} onundo={(key) => undo([key])} onundoall={() => undo(edited)} />
			</section>
		{:else}
			<section class="needs" aria-labelledby="nm-needs-title">
				<h2 id="nm-needs-title">{m.nmFormNeeds()}</h2>
				<ul>
					{#each needs as need (need.label)}
						<li>
							<button type="button" class={[need.done && 'done']} onclick={() => jump(need.id)}>
								{#if need.done}
									<IconCircleCheck class="size-5" aria-hidden="true" />
								{:else}
									<IconCircle class="size-5" aria-hidden="true" />
								{/if}
								{need.label}
								<span class="sr-only">({need.done ? m.nmFormDone() : m.nmFormOpen()})</span>
							</button>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	</aside>

	<div class="bar" {@attach reserveBar}>
		{#if failure}
			<p class="failure" role="alert">
				<IconCircleAlert class="size-5" aria-hidden="true" />
				<span>
					{failure.text}
					{#if failure.href}<a href={failure.href}>{failure.link}</a>{/if}
				</span>
			</p>
		{/if}
		<div class="state">
			{#snippet says()}
				<span class={[summary.brief && 'full']}>{summary.full}</span>
				{#if summary.brief}<span class="brief">{summary.brief}</span>{/if}
			{/snippet}
			{#if summary.to}
				<button type="button" onclick={() => jump(summary.to)}>{@render says()}</button>
			{:else}
				{@render says()}
			{/if}
		</div>
		<!-- Not disabled while sending, which would lose the focus; a second submit is ignored anyway. -->
		<button
			class="nm-pill is-strong"
			disabled={unchanged || twice}
			aria-disabled={$submitting || undefined}
		>
			{#if $submitting}
				<IconLoader class="size-4 animate-spin" aria-hidden="true" />
			{:else}
				<IconCheck class="size-4" aria-hidden="true" />
			{/if}
			{send}
		</button>
	</div>
	<!-- One place that says what is wrong, whichever field it is. -->
	<p class="sr-only" role="status">{problems}</p>
</form>

<style>
	form {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
		align-items: start;
	}
	.parts {
		display: grid;
		min-width: 0;
		gap: 1rem;
	}
	.part,
	aside > section {
		min-width: 0;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		padding: 1rem 1.1rem 1.2rem;
	}
	section.part {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.1rem;
	}
	form :global(h2) {
		font-size: 1.05rem;
		font-weight: 800;
		line-height: 1.3;
		color: var(--strong);
	}
	form :global(.pair) {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.1rem;
		align-items: start;
	}
	form :global(.nm-input) {
		width: 100%;
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: var(--radius-field, 0.75rem);
		background: var(--card);
		padding-inline: 0.75rem;
		/* Smaller text makes phones zoom in on focus. */
		font-size: 1rem;
		line-height: 1.5;
		color: var(--ink);
		transition:
			border-color 150ms ease,
			background-color 300ms ease,
			box-shadow 150ms ease;
	}
	form :global(textarea.nm-input) {
		padding-block: 0.6rem;
	}
	form :global(.nm-input:is(:focus, :focus-within)) {
		border-color: var(--accent);
		outline: none;
		box-shadow: 0 0 0 3px var(--ring);
	}
	form :global(.nm-input::placeholder) {
		color: var(--muted);
		opacity: 0.75;
	}
	form :global(.nm-input:is([aria-invalid='true'], :has([aria-invalid='true']))) {
		border-color: var(--color-error);
	}
	form :global(.auto .nm-input) {
		background: var(--accent-soft);
	}
	.is-code {
		font-family: var(--font-mono, monospace);
	}
	.at {
		display: flex;
		align-items: center;
		gap: 0.25rem;
	}
	.at > span {
		color: var(--muted);
	}
	.at > input {
		min-width: 0;
		min-height: 2.6rem;
		flex: 1;
		background: transparent;
		outline: none;
	}
	.help {
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--ink);
	}
	.help summary {
		width: fit-content;
		padding-block: 0.8rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--strong);
		cursor: pointer;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.help ul {
		display: grid;
		gap: 0.4rem;
		list-style: disc;
		padding-left: 1.1rem;
	}
	.help p {
		margin-block: 0.4rem 0.6rem;
	}
	.switch {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.8rem;
		font-size: 0.9375rem;
		font-weight: 600;
		color: var(--ink);
		cursor: pointer;
	}
	.switch small,
	.account small {
		display: block;
		font-size: 0.8rem;
		font-weight: 500;
		line-height: 1.4;
		color: var(--muted);
	}
	.account {
		font-size: 0.9375rem;
		color: var(--ink);
	}
	.account strong {
		font-size: 0.875rem;
		font-weight: 600;
	}
	.account p {
		padding-block: 0.45rem;
	}
	aside {
		display: grid;
		min-width: 0;
		gap: 1rem;
	}
	.row {
		position: relative;
		overflow: clip;
		margin-top: 0.6rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		container-type: inline-size;
	}
	aside li button {
		display: flex;
		width: 100%;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.6rem;
		font-size: 0.9375rem;
		font-weight: 600;
		text-align: left;
		color: var(--ink);
	}
	aside li button > :global(svg) {
		flex: none;
		color: var(--muted);
	}
	aside li button:hover {
		color: var(--accent);
	}
	aside li button.done {
		font-weight: 500;
		color: var(--muted);
	}
	aside li button.done > :global(svg) {
		color: color-mix(in srgb, var(--color-success) 62%, var(--ink));
	}
	/* In reach however long the form is, above the navigation of a phone. */
	.bar {
		position: sticky;
		bottom: calc(var(--dock-height, 0px) + 0.75rem + env(safe-area-inset-bottom));
		z-index: 15;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: 0.5rem 0.75rem;
		border: 1px solid var(--line);
		border-radius: 1.6rem;
		background: var(--bg-glass);
		padding: 0.55rem 0.55rem 0.55rem 1.1rem;
		backdrop-filter: blur(14px);
		box-shadow: 0 14px 34px -22px rgb(0 0 0 / 0.65);
	}
	/* The site's button back to the top would lie on the one of this bar. */
	:global(button.to-top.to-top) {
		bottom: calc(
			max(1rem, env(safe-area-inset-bottom)) + var(--dock-height, 0px) + var(--nm-bar, 0px)
		);
	}
	.state {
		min-width: 0;
		flex: 1 1 9rem;
		font-size: 0.85rem;
		font-weight: 600;
		line-height: 1.35;
		color: var(--ink);
	}
	.state button {
		min-height: 2.75rem;
		text-align: left;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.failure {
		display: flex;
		flex: 1 0 100%;
		align-items: center;
		gap: 0.6rem;
		font-size: 0.9rem;
		font-weight: 600;
		line-height: 1.4;
		color: var(--strong);
	}
	.failure > :global(svg) {
		flex: none;
		color: var(--color-error);
	}
	.failure a {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.brief {
		display: none;
	}
	/* One row, as high as its button, whatever there is to say: with the navigation of a phone below
	   it, every further line would take the form's place. */
	@media (width < 40rem) {
		.bar {
			display: grid;
			grid-template-columns: minmax(6.5rem, 1fr) auto;
		}
		.failure {
			grid-column: 1 / -1;
		}
		.bar > .nm-pill {
			line-height: 1.2;
		}
		.full {
			display: none;
		}
		.brief {
			display: inline;
		}
	}
	/* The bar says the same where there is one column. */
	@media (width < 64rem) {
		.needs {
			display: none;
		}
	}
	@media (width >= 40rem) {
		form :global(.pair) {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (width >= 64rem) {
		form {
			grid-template-columns: minmax(0, 1fr) 22rem;
		}
		aside {
			position: sticky;
			top: calc(var(--site-header, 3.5rem) + 1rem);
		}
		.bar {
			grid-column: 1 / -1;
		}
	}
</style>
