<script lang="ts">
	/** Gives a direct role to one person or takes it away. It asks first before somebody becomes
	 *  an admin and where there is no way back; everything else can be undone for a moment. */
	import { enhance } from '$app/forms';
	import IconShieldCheck from '~icons/lucide/shield-check';
	import IconSquarePen from '~icons/lucide/square-pen';
	import IconUserMinus from '~icons/lucide/user-minus';
	import type Ask from '#lib/litfass/Ask.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { toasts } from '#lib/toast.svelte.js';
	import { grantFields, roleLabel } from './roles.js';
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

	const confirmed = async (next: string | null): Promise<boolean> => {
		if (self && role === 'admin')
			return (
				(await question?.ask({
					title: m.adminAskSelfTitle(),
					text: m.adminAskSelfText(),
					stay: m.adminKeep(),
					answers: [{ value: 'yes', label: m.adminRoleTake(), tone: 'bad' }]
				})) === 'yes'
			);
		if (next === null && !fields)
			return (
				(await question?.ask({
					title: m.adminAskTakeTitle({ name }),
					text: m.adminAskTakeText(),
					stay: m.adminKeep(),
					answers: [{ value: 'yes', label: m.adminRoleTake(), tone: 'bad' }]
				})) === 'yes'
			);
		if (next !== 'admin') return true;
		return (
			(await question?.ask({
				title: m.adminAskAdminTitle({ name }),
				text: m.adminAskAdminText(),
				stay: m.litfassCancel(),
				answers: [{ value: 'yes', label: m.adminMakeAdmin(), tone: 'main' }]
			})) === 'yes'
		);
	};

	/** The way back is the role from before, which is read before anything is sent. */
	function steps(next: string | null) {
		let before: string | null = null;
		return {
			ask: () => {
				before = role;
				return confirmed(next);
			},
			done: () => {
				toasts.show(
					next ? m.adminRoleNow({ name, role: roleLabel(next) }) : m.adminRoleGone({ name }),
					fields ? { action: { label: m.toastUndo(), run: () => void undo(before) } } : {}
				);
			}
		};
	}
	async function undo(before: string | null) {
		if (!fields || !subject) return;
		const worked = before
			? await sender.post('grantRole', { ...fields, role: before })
			: await sender.post('revokeRole', { subject });
		if (worked) toasts.show(m.adminUndone());
	}
</script>

{#if !fields}
	<p class="admin-empty">
		{m.adminUsersNoGrantTarget()}
		<a class="admin-link" href="/admin/access">{m.adminNavAccess()}</a>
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
					<button type="submit" class="admin-button-quiet" disabled={sender.busy !== null}>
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
				<button type="submit" class="admin-button-quiet" disabled={sender.busy !== null}>
					<IconUserMinus class="size-4" aria-hidden="true" />
					{m.adminRoleTake()}
				</button>
			</form>
		{/if}
	</div>
{/if}
