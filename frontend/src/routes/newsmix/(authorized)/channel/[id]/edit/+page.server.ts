// src/routes/channel/[id]/edit/+page.server.ts
import { error, fail, redirect } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { superValidate } from 'sveltekit-superforms';
import { valibot } from 'sveltekit-superforms/adapters';
import {
	getSource,
	getBloats,
	getPendingEditForUser,
	listDestinations,
	getAccount,
	insertFile,
	updateSource,
	replaceBloats,
	insertPendingEdit,
	updatePendingEdit
} from '#lib/server/newsmix/newsmixApi';
import { channelSchema } from './schema';
import { uploadImageWithPreset } from '#lib/server/newsmix/backblaze';
import { logError } from '#lib/server/core/errorLog.js';

export const load: PageServerLoad = async ({ params, locals }) => {
	const channelId = parseInt(params.id);
	if (isNaN(channelId)) {
		throw error(404, 'Channel not found');
	}

	// Get the channel
	const channel = await getSource(channelId);

	if (!channel) {
		throw error(404, 'Channel not found');
	}

	// Get existing bloats
	const bloatPatterns = await getBloats(channelId);

	// Check for pending edits by this user
	const pendingEdit = await getPendingEditForUser(channelId, locals.user!.id);

	// Parse pending bloats if they exist
	let pendingBloats: string[] = [];
	if (pendingEdit?.bloats) {
		try {
			pendingBloats = JSON.parse(pendingEdit.bloats);
		} catch (e) {
			logError('Failed to parse pending bloats', e);
		}
	}

	// Use pending edit data if available, otherwise use channel data
	const formData = pendingEdit
		? {
				channelName: pendingEdit.channelName || channel.channelName,
				username: pendingEdit.username || channel.username,
				bias: pendingEdit.bias || channel.bias,
				invite: pendingEdit.invite || channel.invite || '',
				avatar: pendingEdit.avatar || channel.avatar || '',
				bloats: pendingBloats
			}
		: {
				channelName: channel.channelName,
				username: channel.username ?? '',
				bias: channel.bias ?? '',
				invite: channel.invite || '',
				avatar: channel.avatar || '',
				bloats: bloatPatterns,
				displayName: channel.displayName || '',
				description: channel.description || '',
				rating: channel.rating?.toString() || '',
				destination: channel.destination?.toString() || '',
				isActive: channel.isActive ?? false,
				isSpread: channel.isSpread ?? true
			};

	const isAdmin = locals.user!.isAdmin;
	// Editors without admin rights only see and submit the public fields; the
	// rating, destination, flags and posting account never reach them.
	if (!isAdmin) {
		for (const key of [
			'displayName',
			'description',
			'rating',
			'destination',
			'isActive',
			'isSpread'
		])
			delete (formData as Record<string, unknown>)[key];
	}
	const form = await superValidate(formData as any, valibot(channelSchema) as any);

	// Admin-only reference data. Account attachment is display-only here: only the
	// collector bot may add/remove a source's Telegram account, since that's what
	// actually joins/leaves the channel. The site just shows which one is attached.
	const destinationOptions = isAdmin ? await listDestinations() : [];
	const currentAccount = isAdmin && channel.apiId ? await getAccount(channel.apiId) : null;

	return {
		form,
		channel: {
			channelId: channel.channelId,
			channelName: channel.channelName,
			username: channel.username,
			bias: channel.bias,
			invite: channel.invite,
			avatar: channel.avatar
		},
		pendingEdit,
		isAdmin,
		existingBloats: bloatPatterns,
		destinationOptions,
		currentAccount
	};
};

export const actions: Actions = {
	default: async ({ request, params, locals }) => {
		const channelId = parseInt(params.id);
		const formData = await request.formData();
		const form = await superValidate(formData as any, valibot(channelSchema) as any);
		const fd: any = form.data;

		if (!form.valid) {
			return fail(400, { form });
		}

		try {
			// Handle avatar upload if file is provided
			let avatarFileId = fd.avatar || null;
			const avatarFile = formData.get('avatarFile') as File | null;

			if (avatarFile && avatarFile.size > 0) {
				try {
					// Upload with logo preset (96x96px as defined in IMAGE_SIZES)
					const uploadResult = await uploadImageWithPreset(avatarFile, 'logo');

					if (!uploadResult.success) {
						return fail(500, {
							form,
							message: `Failed to upload avatar: ${uploadResult.error}`
						});
					}

					// Save file metadata to database
					const fileRecord = await insertFile({
						id: crypto.randomUUID(),
						key: uploadResult.key,
						fileName: avatarFile.name,
						contentType: avatarFile.type,
						sizeBytes: avatarFile.size,
						uploadedBy: locals.user!.id
					});
					avatarFileId = fileRecord.id;
				} catch (error) {
					logError('Avatar upload failed', error);
					return fail(500, {
						form,
						message: 'Failed to upload avatar. Please try again.'
					});
				}
			}

			// Clean username (remove @ if present)
			const cleanUsername = fd.username?.trim().replace(/^@/, '') || null;

			if (locals.user!.isAdmin) {
				// Admin: Apply changes directly, including the extended/admin-only fields
				// Note: apiId (the account attached to this source) is intentionally not
				// writable here - only ptb-nn may attach/detach an account, since that's
				// what actually joins/leaves the channel with that account's Telegram session.
				const rating = fd.rating ? parseInt(fd.rating, 10) : null;
				const destination = fd.destination ? parseInt(fd.destination, 10) : null;

				await updateSource(channelId, {
					channelName: fd.channelName,
					username: cleanUsername,
					bias: fd.bias,
					invite: fd.invite || null,
					avatar: avatarFileId,
					displayName: fd.displayName || null,
					description: fd.description || null,
					rating: Number.isNaN(rating!) ? null : rating,
					destination: Number.isNaN(destination!) ? null : destination,
					isActive: fd.isActive,
					isSpread: fd.isSpread
				});
				await replaceBloats(channelId, fd.bloats || []);
			} else {
				// Non-admin: Create or update pending edit
				const existingPending = await getPendingEditForUser(channelId, locals.user!.id);

				const bloatsJson = JSON.stringify(fd.bloats || []);

				if (existingPending) {
					// Update existing pending edit
					await updatePendingEdit(existingPending.id, {
						channelName: fd.channelName,
						username: cleanUsername,
						bias: fd.bias,
						invite: fd.invite || null,
						avatar: avatarFileId,
						bloats: bloatsJson,
						createdAt: new Date()
					});
				} else {
					// Create new pending edit
					await insertPendingEdit({
						channelId,
						userId: locals.user!.id,
						channelName: fd.channelName,
						username: cleanUsername,
						bias: fd.bias,
						invite: fd.invite || null,
						avatar: avatarFileId,
						bloats: bloatsJson,
						status: 'pending'
					});
				}
			}

			throw redirect(302, `/newsmix/channel/${channelId}`);
		} catch (error) {
			logError('Error saving channel', error);
			return fail(500, { form, message: 'Failed to save changes' });
		}
	}
};
