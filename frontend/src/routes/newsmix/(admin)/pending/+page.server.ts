import { redirect } from '@sveltejs/kit';
import { publicSource } from '#lib/server/newsmix/visibility.js';
import type { PageServerLoad, Actions } from './$types';
import {
	deletePendingCreation,
	deletePendingEdit,
	getPendingCreation,
	getPendingEdit,
	getSource,
	insertSource,
	listPending,
	replaceBloats,
	updatePendingCreation,
	updatePendingEdit,
	updateSource
} from '#lib/server/newsmix/newsmixApi';
import { deleteFileFromStorage, getAvatarUrlsByFileIds } from '#lib/server/newsmix/backblaze';
import { logError } from '#lib/server/core/errorLog.js';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user) {
		throw redirect(302, `/login?next=${encodeURIComponent(url.pathname)}`);
	}
	const isAdmin = locals.user!.isAdmin;
	const { edits, creations } = await listPending(isAdmin ? undefined : locals.user!.id);

	const avatarUrls = await getAvatarUrlsByFileIds([
		...edits.map((e: any) => e.editAvatarFile?.id),
		...edits.map((e: any) => e.source?.avatar),
		...creations.map((c: any) => c.avatarFile?.id)
	]);

	return {
		pendingEdits: edits.map((item: any) => ({
			...item,
			// Non-admins only see their own edits, and only the public source fields.
			source: isAdmin ? item.source : publicSource(item.source),
			sourceAvatarUrl: item.source?.avatar ? (avatarUrls.get(item.source.avatar) ?? null) : null,
			editAvatarUrl: item.editAvatarFile ? (avatarUrls.get(item.editAvatarFile.id) ?? null) : null
		})),
		pendingCreations: creations.map((item: any) => ({
			...item,
			avatarUrl: item.avatarFile ? (avatarUrls.get(item.avatarFile.id) ?? null) : null
		})),
		isAdmin
	};
};

export const actions: Actions = {
	approve: async ({ request, locals }) => {
		if (!locals.user?.isAdmin) return { success: false, error: 'Admin access required' };
		const formData = await request.formData();
		const editId = Number(formData.get('editId'));
		const edit = await getPendingEdit(editId);
		if (!edit) return { success: false, error: 'Edit not found' };
		const source = await getSource(Number(edit.channelId));
		try {
			const updateData: Record<string, string | null> = {};
			for (const key of ['channelName', 'username', 'bias', 'invite'] as const) {
				if (edit[key] !== null && edit[key] !== undefined) updateData[key] = edit[key];
			}
			if (edit.avatar) updateData.avatar = edit.avatar;
			await updateSource(Number(edit.channelId), updateData);
			if (source?.avatar && edit.avatar && edit.avatar !== source.avatar) {
				await deleteFileFromStorage(source.avatar);
			}
			if (edit.bloats) {
				try {
					await replaceBloats(Number(edit.channelId), JSON.parse(edit.bloats));
				} catch (parseError) {
					logError('Error parsing bloats', parseError);
				}
			}
			await updatePendingEdit(editId, {
				status: 'approved',
				reviewedAt: new Date(),
				reviewedBy: locals.user.id
			});
			return { success: true };
		} catch (error) {
			logError('Error approving edit', error);
			return { success: false, error: 'Failed to approve edit' };
		}
	},

	reject: async ({ request, locals }) => {
		if (!locals.user?.isAdmin) return { success: false, error: 'Admin access required' };
		const formData = await request.formData();
		const editId = Number(formData.get('editId'));
		const edit = await getPendingEdit(editId);
		if (edit?.avatar) await deleteFileFromStorage(edit.avatar);
		await updatePendingEdit(editId, {
			status: 'rejected',
			reviewedAt: new Date(),
			reviewedBy: locals.user.id
		});
		return { success: true };
	},

	remove: async ({ request, locals }) => {
		if (!locals.user) return { success: false, error: 'Authentication required' };
		const editId = Number((await request.formData()).get('editId'));
		const edit = await getPendingEdit(editId);
		if (!edit) return { success: false, error: 'Edit not found' };
		if (edit.userId !== locals.user.id) {
			return { success: false, error: 'You can only remove your own pending edits' };
		}
		if (edit.avatar) await deleteFileFromStorage(edit.avatar);
		await deletePendingEdit(editId);
		return { success: true };
	},

	approveCreation: async ({ request, locals }) => {
		if (!locals.user?.isAdmin) return { success: false, error: 'Admin access required' };
		const creationId = Number((await request.formData()).get('creationId'));
		const creation = await getPendingCreation(creationId);
		if (!creation) return { success: false, error: 'Creation not found' };
		try {
			await insertSource({
				channelId: creation.channelId,
				channelName: creation.channelName,
				username: creation.username,
				bias: creation.bias,
				invite: creation.invite,
				avatar: creation.avatar
			});
			if (creation.bloats) {
				try {
					await replaceBloats(Number(creation.channelId), JSON.parse(creation.bloats));
				} catch (parseError) {
					logError('Error parsing bloats', parseError);
				}
			}
			await updatePendingCreation(creationId, {
				status: 'approved',
				reviewedAt: new Date(),
				reviewedBy: locals.user.id
			});
			return { success: true };
		} catch (error) {
			logError('Error approving creation', error);
			return {
				success: false,
				error: 'Failed to approve creation. The channel ID may already exist.'
			};
		}
	},

	rejectCreation: async ({ request, locals }) => {
		if (!locals.user?.isAdmin) return { success: false, error: 'Admin access required' };
		const creationId = Number((await request.formData()).get('creationId'));
		const creation = await getPendingCreation(creationId);
		if (creation?.avatar) await deleteFileFromStorage(creation.avatar);
		await updatePendingCreation(creationId, {
			status: 'rejected',
			reviewedAt: new Date(),
			reviewedBy: locals.user.id
		});
		return { success: true };
	},

	removeCreation: async ({ request, locals }) => {
		if (!locals.user) return { success: false, error: 'Authentication required' };
		const creationId = Number((await request.formData()).get('creationId'));
		const creation = await getPendingCreation(creationId);
		if (!creation) return { success: false, error: 'Creation not found' };
		if (creation.userId !== locals.user.id) {
			return { success: false, error: 'You can only remove your own pending creations' };
		}
		if (creation.avatar) await deleteFileFromStorage(creation.avatar);
		await deletePendingCreation(creationId);
		return { success: true };
	}
};
