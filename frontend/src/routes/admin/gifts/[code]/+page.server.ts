import {
	actionFail,
	actionOk,
	adminActions,
	backendWrite,
	section
} from '#lib/server/admin/console.js';
import { parseGiftEdit } from '#lib/server/admin/forms.js';
import { PRO_DAILY_LIMIT } from '#lib/server/auth/access.js';
import { getGiftDetail, updateGift } from '#lib/server/data/dataApi.js';
import { SITE_URL } from '#lib/site.js';

export const load = async ({ parent, params }) => {
	await parent();
	const code = params.code ?? '';
	const detail = await section(() => getGiftDetail(code));
	return {
		code,
		detail,
		url: `${SITE_URL}/gift/${code}`,
		proLimit: PRO_DAILY_LIMIT,
		checkedAt: Date.now()
	};
};

export const actions = adminActions({
	update: async ({ request }) => {
		const parsed = parseGiftEdit(await request.formData());
		if (!parsed.ok) return actionFail(400, parsed.message);
		const failed = await backendWrite(() => updateGift(parsed.value), 'adminGiftsSaveFailed');
		if (failed) return failed;
		return actionOk('adminGiftsSaved');
	}
});
