import { randomBytes } from 'node:crypto';
import {
	actionFail,
	actionOk,
	adminActions,
	backendWrite,
	describeFailure,
	section
} from '#lib/server/admin/console.js';
import { parseGift } from '#lib/server/admin/forms.js';
import { PRO_DAILY_LIMIT } from '#lib/server/auth/access.js';
import { BackendError } from '#lib/server/core/backend.js';
import { createGift, getGiftDetail, listGifts } from '#lib/server/data/dataApi.js';
import { track } from '#lib/server/telemetry/telemetry.js';
import { SITE_URL } from '#lib/site.js';

/** The most codes one answer holds, the newest first. */
const LIMIT = 500;

export const load = async ({ parent, url }) => {
	await parent();
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 64);
	const gifts = await section(() => listGifts(q));
	return {
		q,
		limit: LIMIT,
		checkedAt: Date.now(),
		site: SITE_URL,
		proLimit: PRO_DAILY_LIMIT,
		gifts
	};
};

/** Whether a gift has this code. Any answer but "not found" for a missing one throws. */
async function codeTaken(code: string): Promise<boolean> {
	try {
		await getGiftDetail(code);
		return true;
	} catch (err) {
		if (err instanceof BackendError && err.detail.status === 404) return false;
		throw err;
	}
}

export const actions = adminActions({
	create: async ({ request, cookies }) => {
		const parsed = parseGift(await request.formData());
		if (!parsed.ok) return actionFail(400, parsed.message);
		const { kind, days, maxUses, validFrom, validUntil } = parsed.value;
		const own = parsed.value.code;
		// The backend would give an existing code new terms and keep its claims, so nothing is
		// created until it has said that nobody has this one.
		if (own) {
			let taken = true;
			const unsure = await backendWrite(
				async () => (taken = await codeTaken(own)),
				'adminGiftsFailed'
			);
			if (unsure) return unsure;
			if (taken) return actionFail(409, 'adminGiftsTaken');
		}
		const code = own ?? randomBytes(9).toString('base64url');
		try {
			await createGift({ code, kind, days, maxUses, validFrom, validUntil });
		} catch (err) {
			// The backend refuses an existing code itself; the check above is only the quick path.
			if (err instanceof BackendError && err.detail.status === 409) {
				return actionFail(409, 'adminGiftsTaken');
			}
			return actionFail(502, 'adminGiftsFailed', describeFailure(err));
		}
		await track(request, cookies, 'gift_create', code, { kind, days, maxUses }).catch(() => {});
		return {
			...actionOk('adminGiftsCreated', code),
			code,
			url: `${SITE_URL}/gift/${code}`,
			kind,
			days
		};
	}
});
