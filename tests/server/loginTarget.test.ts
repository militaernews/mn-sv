/** The login page says beforehand which pages need a pass; the server decides. */
import { expect, test } from 'bun:test';
import { needsPass } from '#lib/login/target.js';
import { isApiPath, ROUTE_RULES } from '#lib/server/auth/routes.js';

test('the login page names the same locked pages as the server', () => {
	for (const { prefix, right } of ROUTE_RULES) {
		if (isApiPath(`${prefix}/`)) continue;
		expect({ prefix, locked: needsPass(prefix) }).toEqual({ prefix, locked: right === 'apps' });
	}
});
