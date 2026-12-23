/** What happens around a change of a direct role, wherever the console offers it: it asks before
 *  somebody becomes an admin and where there is no way back, and offers "Undo" for the rest. */
import type Ask from '#lib/litfass/Ask.svelte';
import { m } from '#lib/paraglide/messages.js';
import { toasts } from '#lib/toast.svelte.js';
import { grantFields, roleLabel } from './roles.js';
import type { Sender, Steps } from './send.svelte.js';

export interface RoleTarget {
	/** Who, as a sign-in records it: `email:…`, `tg:…` or, without an address, `google:…`. */
	subject: string;
	name: string;
	/** The direct role right now. */
	role: string | null;
	/** It is the viewer's own role. */
	self?: boolean;
}

export function roleSteps(options: {
	/** The role after the change, null for none. */
	next: () => string | null;
	/** Read once, before anything is sent: afterwards the page shows the new state. */
	who: () => RoleTarget | null;
	sender: Sender;
	question: () => Ask | undefined;
	done?: (target: RoleTarget) => void;
}): Required<Pick<Steps, 'ask' | 'done'>> {
	const { next, who, sender, question } = options;
	let target: RoleTarget | null = null;
	let role: string | null = null;

	async function confirmed({ name, role: before, self, subject }: RoleTarget): Promise<boolean> {
		const take = { value: 'yes', label: m.adminRoleTake(), tone: 'bad' as const };
		const about =
			self && before === 'admin'
				? {
						title: m.adminAskSelfTitle(),
						text: m.adminAskSelfText(),
						stay: m.adminKeep(),
						answers: [take]
					}
				: role === null && !grantFields(subject)
					? {
							title: m.adminAskTakeTitle({ name }),
							text: m.adminAskTakeText(),
							stay: m.adminKeep(),
							answers: [take]
						}
					: role === 'admin'
						? {
								title: m.adminAskAdminTitle({ name }),
								text: m.adminAskAdminText(),
								stay: m.litfassCancel(),
								answers: [{ value: 'yes', label: m.adminMakeAdmin(), tone: 'main' as const }]
							}
						: null;
		return !about || (await question()?.ask(about)) === 'yes';
	}

	async function undo({ subject, role: before }: RoleTarget) {
		const fields = grantFields(subject);
		if (!fields) return;
		const worked = before
			? await sender.post('grantRole', { ...fields, role: before })
			: await sender.post('revokeRole', { subject });
		if (worked) toasts.show(m.adminUndone());
	}

	return {
		ask: async () => {
			target = who();
			role = next();
			return target !== null && confirmed(target);
		},
		done: () => {
			if (!target) return;
			const changed = target;
			const { name, subject } = changed;
			options.done?.(changed);
			toasts.show(
				role ? m.adminRoleNow({ name, role: roleLabel(role) }) : m.adminRoleGone({ name }),
				grantFields(subject)
					? { action: { label: m.toastUndo(), run: () => void undo(changed) } }
					: {}
			);
		}
	};
}
