import { randomBytes } from 'node:crypto';
import { fail } from '@sveltejs/kit';
import { requireRight } from '#lib/server/auth/viewer.js';
import { createGift } from '#lib/server/data/dataApi.js';
import { track } from '#lib/server/telemetry/telemetry.js';

export const prerender = false;

const KINDS = ['pro', 'max', 'reset'] as const;

export const load = ({ locals }) => {
	requireRight(locals, 'admin');
	return {};
};

export const actions = {
	create: async ({ request, cookies, locals }) => {
		requireRight(locals, 'admin');
		const form = await request.formData();
		const code = String(form.get('code') ?? '')
			.trim()
			.slice(0, 64);
		const kind = String(form.get('kind') ?? '');
		const days = Math.min(Math.max(Number(form.get('days')) || 30, 1), 90);
		if (!/^[A-Za-z0-9_-]{4,64}$/.test(code)) return fail(400, { message: 'Invalid code' });
		if (!KINDS.includes(kind as (typeof KINDS)[number]))
			return fail(400, { message: 'Invalid kind' });
		await createGift(code, kind as (typeof KINDS)[number], days);
		await track(request, cookies, 'gift_create', code, { kind, days });
		return { success: true, code, kind, days };
	},
	generate: async ({ request, cookies, locals }) => {
		requireRight(locals, 'admin');
		const form = await request.formData();
		const kind = String(form.get('kind') ?? '');
		const days = Math.min(Math.max(Number(form.get('days')) || 30, 1), 90);
		if (!KINDS.includes(kind as (typeof KINDS)[number]))
			return fail(400, { message: 'Invalid kind' });
		const code = randomBytes(9).toString('base64url');
		await createGift(code, kind as (typeof KINDS)[number], days);
		await track(request, cookies, 'gift_create', code, { kind, days });
		return { success: true, code, kind, days };
	}
};
