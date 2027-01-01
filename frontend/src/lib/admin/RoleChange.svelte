<script lang="ts">
	/** Gives a direct role to one person or takes it away. */
	import { enhance } from '$app/forms';
	import IconShieldCheck from '~icons/lucide/shield-check';
	import IconSquarePen from '~icons/lucide/square-pen';
	import IconUserMinus from '~icons/lucide/user-minus';
	import type Ask from '#lib/litfass/Ask.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { roleSteps } from './roleSteps.js';
	import { grantFields } from './roles.js';
	import type { Sender } from './send.svelte.js';

	let {
		subject,
		name,
		role,
		self = false,
		sender,
		question
	}: {
		/** Who, as a sign-in records it: `email:…`, `tg:…` or, without an address, `google:…`. */
		subject: string | null;
		name: string;
		/** The direct role right now. */
		role: string | null;
		/** It is the viewer's own role. */
		self?: boolean;
		sender: Sender;
		question: Ask | undefined;
	} = $props();

	/** What a new role needs. Without an address or a Telegram ID one can only be taken away. */
	const fields = $derived(subject ? grantFields(subject) : null);

	const steps = (next: string | null) =>
		roleSteps({
			next: () => next,
			who: () => (subject ? { subject, name, role, self } : null),
			sender,
			question: () => question
		});
</script>

{#if !fields}
	<p class="rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">
		{m.adminUsersNoGrantTarget()}
		<a
			class="inline-flex min-h-11 items-center gap-1 -my-2.5 text-[0.8125rem] font-bold text-accent whitespace-nowrap hover:underline hover:underline-offset-[3px]"
			href="/admin/access">{m.adminNavAccess()}</a
		>
	</p>
{/if}
{#if fields || role}
	<div class={['flex flex-wrap gap-2', !fields && 'mt-3']}>
		{#each fields ? ['editor', 'admin'] : [] as next (next)}
			{#if role !== next}
				<form
					method="POST"
					action="?/grantRole"
					use:enhance={sender.form('grantRole', steps(next))}
				>
					<input type="hidden" name="provider" value={fields?.provider} />
					<input type="hidden" name="value" value={fields?.value} />
					<input type="hidden" name="role" value={next} />
					<button
						type="submit"
						class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
						disabled={sender.busy !== null}
					>
						{#if next === 'admin'}
							<IconShieldCheck class="size-4" aria-hidden="true" />
							{m.adminMakeAdmin()}
						{:else}
							<IconSquarePen class="size-4" aria-hidden="true" />
							{m.adminMakeEditor()}
						{/if}
					</button>
				</form>
			{/if}
		{/each}
		{#if role && subject}
			<form
				method="POST"
				action="?/revokeRole"
				use:enhance={sender.form('revokeRole', steps(null))}
			>
				<input type="hidden" name="subject" value={subject} />
				<button
					type="submit"
					class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					disabled={sender.busy !== null}
				>
					<IconUserMinus class="size-4" aria-hidden="true" />
					{m.adminRoleTake()}
				</button>
			</form>
		{/if}
	</div>
{/if}
