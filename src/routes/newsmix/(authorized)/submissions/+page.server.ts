// @ts-nocheck - migrated from the standalone Newsmix app.
import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
	deletePendingCreation,
	deletePendingEdit,
	getPendingCreation,
	getPendingEdit,
	listSubmissions
} from '#mix/server/newsmixApi';
import { deleteFileFromStorage, getSignedDownloadUrl } from '#mix/server/backblaze';

export const load: PageServerLoad = async ({ locals }) => {
	const { creations: userCreations, edits: userEdits } = await listSubmissions(locals.user!.id);
	const creationsWithAvatars = await Promise.all(
		userCreations.map(async (item: any) => ({
			...item,
			avatarUrl: item.avatarFile?.key ? await getSignedDownloadUrl(item.avatarFile.key) : null
		}))
	);
	const editsWithAvatars = await Promise.all(
		userEdits.map(async (item: any) => ({
			...item,
			avatarUrl: item.avatarFile?.key ? await getSignedDownloadUrl(item.avatarFile.key) : null
		}))
	);
	return {
		user: locals.user,
		pendingCreations: creationsWithAvatars,
		pendingEdits: editsWithAvatars
	};
};

export const actions: Actions = {
	deleteCreation: async ({ request, locals }) => {
		if (!locals.user) return fail(401, { error: 'You must be logged in to delete submissions' });
		const formData = await request.formData();
		const id = Number(formData.get('id'));
		if (!Number.isInteger(id) || id <= 0) return fail(400, { error: 'Invalid submission ID' });
		try {
			const submission = await getPendingCreation(id, locals.user.id);
			if (!submission) return fail(404, { error: 'Submission not found' });
			if (submission.status !== 'pending')
				return fail(400, { error: 'Only pending submissions can be deleted' });
			if (submission.avatar) await deleteFileFromStorage(submission.avatar);
			await deletePendingCreation(id);
			return { success: true, message: 'Submission deleted successfully' };
		} catch (error) {
			console.error('Error deleting creation:', error);
			return fail(500, { error: 'Failed to delete submission. Please try again.' });
		}
	},
	deleteEdit: async ({ request, locals }) => {
		if (!locals.user) return fail(401, { error: 'You must be logged in to delete submissions' });
		const formData = await request.formData();
		const id = Number(formData.get('id'));
		if (!Number.isInteger(id) || id <= 0) return fail(400, { error: 'Invalid edit ID' });
		try {
			const edit = await getPendingEdit(id, locals.user.id);
			if (!edit) return fail(404, { error: 'Edit not found' });
			if (edit.status !== 'pending')
				return fail(400, { error: 'Only pending edits can be deleted' });
			if (edit.avatar) await deleteFileFromStorage(edit.avatar);
			await deletePendingEdit(id);
			return { success: true, message: 'Edit deleted successfully' };
		} catch (error) {
			console.error('Error deleting edit:', error);
			return fail(500, { error: 'Failed to delete edit. Please try again.' });
		}
	}
};
