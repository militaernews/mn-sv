import { redirect } from '@sveltejs/kit';

export const prerender = false;

/** Old `/invite?ref=123` links point at the new `/invite/123` path. */
export const load = ({ url }) => {
	const ref = Number(url.searchParams.get('ref') ?? 0);
	if (Number.isFinite(ref) && ref > 0) redirect(307, `/invite/${ref}`);
	redirect(302, '/profile');
};
