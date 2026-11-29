// @ts-nocheck - migrated from the standalone Newsmix app.
// src/routes/channel/[id]/edit/+page.server.ts
import { error, fail, redirect } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { superValidate } from 'sveltekit-superforms';
import { valibot } from 'sveltekit-superforms/adapters';
import { db } from '#mix/server/db';
import { sources, bloats, destinations, accounts, pendingEdits, files } from '#mix/server/schema';
import { eq, and } from 'drizzle-orm';
import { channelSchema } from './schema';
import { uploadImageWithPreset } from '#mix/server/backblaze';

export const load: PageServerLoad = async ({ params, locals }) => {
	const channelId = parseInt(params.id);
	if (isNaN(channelId)) {
		throw error(404, 'Channel not found');
	}

	// Get the channel
	const channel = await db.query.sources.findFirst({
		where: eq(sources.channelId, channelId)
	});

	if (!channel) {
		throw error(404, 'Channel not found');
	}

	// Get existing bloats
	const existingBloats = await db.query.bloats.findMany({
		where: eq(bloats.channelId, channelId)
	});

	const bloatPatterns = existingBloats.map((b) => b.pattern);

	// Check for pending edits by this user
	const pendingEdit = await db.query.pendingEdits.findFirst({
		where: and(
			eq(pendingEdits.channelId, channelId),
			eq(pendingEdits.userId, locals.user!.id),
			eq(pendingEdits.status, 'pending')
		)
	});

	// Parse pending bloats if they exist
	let pendingBloats: string[] = [];
	if (pendingEdit?.bloats) {
		try {
			pendingBloats = JSON.parse(pendingEdit.bloats);
		} catch (e) {
			console.error('Failed to parse pending bloats:', e);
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

	const form = await superValidate(formData as any, valibot(channelSchema) as any);
	const fd: any = form.data;

	// Admin-only reference data. Account attachment is display-only here: only ptb-nn
	// may add/remove a source's Telegram account, since that's what actually joins/leaves
	// the channel. mix-sv just shows which account is currently attached.
	const isAdmin = locals.user!.isAdmin;
	const destinationOptions = isAdmin ? await db.select().from(destinations) : [];
	const currentAccount = channel.apiId
		? (await db.select().from(accounts).where(eq(accounts.accountId, channel.apiId)).limit(1))[0]
		: null;

	return {
		form,
		channel,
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
					const [fileRecord] = await db
						.insert(files)
						.values({
							id: crypto.randomUUID(),
							key: uploadResult.key,
							fileName: avatarFile.name,
							contentType: avatarFile.type,
							sizeBytes: avatarFile.size,
							uploadedBy: locals.user!.id
						})
						.returning();

					avatarFileId = fileRecord.id;
				} catch (error) {
					console.error('Avatar upload failed:', error);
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

				await db
					.update(sources)
					.set({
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
					})
					.where(eq(sources.channelId, channelId));

				// Update bloats - delete all existing and insert new ones
				await db.delete(bloats).where(eq(bloats.channelId, channelId));

				if (fd.bloats && fd.bloats.length > 0) {
					await db.insert(bloats).values(
						fd.bloats.map((pattern) => ({
							channelId: channelId,
							pattern
						}))
					);
				}
			} else {
				// Non-admin: Create or update pending edit
				const existingPending = await db.query.pendingEdits.findFirst({
					where: and(
						eq(pendingEdits.channelId, channelId),
						eq(pendingEdits.userId, locals.user!.id),
						eq(pendingEdits.status, 'pending')
					)
				});

				const bloatsJson = JSON.stringify(fd.bloats || []);

				if (existingPending) {
					// Update existing pending edit
					await db
						.update(pendingEdits)
						.set({
							channelName: fd.channelName,
							username: cleanUsername,
							bias: fd.bias,
							invite: fd.invite || null,
							avatar: avatarFileId,
							bloats: bloatsJson,
							createdAt: new Date()
						})
						.where(eq(pendingEdits.id, existingPending.id));
				} else {
					// Create new pending edit
					await db.insert(pendingEdits).values({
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
			console.error('Error saving channel:', error);
			return fail(500, { form, message: 'Failed to save changes' });
		}
	}
};
