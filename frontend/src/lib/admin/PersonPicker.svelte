<script lang="ts">
	/** A field for an address or an ID that also takes a name: it lists the people who fit, and
	 *  one tap fills in what belongs to them. */
	import { tick } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { contactOf, readIdentity } from './access.js';
	import Marked from './Marked.svelte';
	import PersonMark from './PersonMark.svelte';
	import { matches, personName, type Person } from './people.js';
	import { roleLabel, roleTone } from './roles.js';

	let {
		people,
		value = $bindable(''),
		name,
		label,
		hint,
		telegram = false,
		onpick
	}: {
		/** Everybody who can be found by name. */
		people: readonly Person[];
		value: string;
		/** Name of the form field. */
		name: string;
		label: string;
		hint?: string;
		/** Only accounts of Telegram fit. */
		telegram?: boolean;
		onpick?: (person: Person) => void;
	} = $props();

	const own = $props.id();
	let field = $state<HTMLInputElement>();
	let list = $state<HTMLElement>();
	/** Told off only after somebody has finished typing. */
	let left = $state(false);

	const identity = $derived.by(() => {
		const read = readIdentity(value);
		return telegram && read?.provider !== 'telegram' ? null : read;
	});
	const known = $derived(
		identity ? people.find(({ subject }) => subject === identity.subject) : undefined
	);
	const usable = (person: Person) =>
		telegram ? person.telegramId !== null : Boolean(person.email || person.telegramId);
	const found = $derived(
		value.trim() && !known
			? people.filter((person) => usable(person) && matches(person, value.replace(/^@/, '')))
			: []
	);
	const SHOWN = 4;
	const problem = $derived(
		!value.trim() || identity
			? ''
			: telegram
				? m.adminAccessUnreadTelegram()
				: m.adminAccessUnread()
	);
	const help = $derived(
		found.length > SHOWN
			? m.toolsCount({ count: SHOWN, total: found.length })
			: (!found.length && problem) || hint
	);
	/** The browser says it when the form is sent with a name or half an address. */
	const check = (node: HTMLInputElement) => node.setCustomValidity(problem);

	async function pick(person: Person) {
		value = (telegram ? null : person.email) ?? String(person.telegramId);
		left = false;
		onpick?.(person);
		await tick();
		field?.focus();
	}
	function step(event: KeyboardEvent, by: number) {
		const buttons = [...(list?.querySelectorAll('button') ?? [])];
		if (!buttons.length) return;
		event.preventDefault();
		const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
		(at + by < 0 ? field : buttons[Math.min(at + by, buttons.length - 1)])?.focus();
	}
	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'ArrowDown') step(event, 1);
		else if (event.key === 'ArrowUp' && document.activeElement !== field) step(event, -1);
		else if (event.key === 'Escape' && document.activeElement !== field) field?.focus();
		else if (event.key === 'Enter' && event.target === field && !identity && found.length === 1) {
			// The name was clear enough. A second Enter sends the form.
			event.preventDefault();
			void pick(found[0]);
		}
	}
</script>

<!-- svelte-ignore a11y_no_static_element_interactions (the arrow keys move between field and list) -->
<div {onkeydown}>
	<label class="block text-[0.8125rem]">
		<span class="mb-1 block font-bold text-strong">{label}</span>
		<input
			bind:this={field}
			bind:value
			{name}
			class="w-full min-h-11 rounded-xl border border-line bg-page-2 px-3 py-2 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
			type="text"
			inputmode={telegram ? undefined : 'email'}
			autocomplete="off"
			autocapitalize="none"
			spellcheck="false"
			maxlength="254"
			required
			aria-describedby="{own}-hint"
			aria-invalid={left && problem && !found.length ? true : undefined}
			onblur={() => (left = true)}
			oninput={() => (left = false)}
			{@attach check}
		/>
	</label>

	{#if found.length}
		<div
			class="mt-1.5 grid grid-cols-[minmax(0,1fr)] gap-1 rounded-[0.875rem] border border-line bg-card p-1"
			bind:this={list}
			role="group"
			aria-label={m.adminAccessKnown()}
		>
			{#each found.slice(0, SHOWN) as person (person.uid)}
				<button
					type="button"
					class="flex min-h-12 items-center gap-2.5 rounded-[0.65rem] px-2 py-[0.35rem] text-left transition-colors duration-150 ease-[ease] hover:bg-accent-soft focus-visible:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
					onclick={() => pick(person)}
				>
					<PersonMark name={personName(person)} role={person.role} />
					<span class="min-w-0 flex-1">
						<strong
							class="block overflow-hidden text-ellipsis whitespace-nowrap text-sm text-strong"
							><Marked text={personName(person)} query={value} /></strong
						>
						<span class="block overflow-hidden text-ellipsis whitespace-nowrap text-xs text-muted"
							><Marked text={contactOf(person)} query={value} /></span
						>
					</span>
					<span
						class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
						data-tone={roleTone(person.role)}>{roleLabel(person.role)}</span
					>
				</button>
			{/each}
		</div>
	{/if}
	<p
		id="{own}-hint"
		class={[
			'mt-1.5 text-[0.8125rem] empty:hidden',
			left && problem && !found.length
				? 'text-[color-mix(in_oklab,var(--color-error)_70%,var(--strong))]'
				: 'text-muted'
		]}
	>
		{help}
	</p>
	<span class="sr-only" role="status">
		{found.length ? `${m.adminAccessKnown()}: ${found.length}` : ''}
	</span>
</div>
