import { json } from '@sveltejs/kit';
import { requireAuth } from '$lib/server/auth';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = (event) => {
	requireAuth(event);
	return json({ ok: true });
};
