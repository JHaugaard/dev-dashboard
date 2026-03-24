import { json, error } from '@sveltejs/kit';
import { requireAuth } from '$lib/server/auth';
import { killProject } from '$lib/server/db';
import type { RequestHandler } from './$types';

export const PATCH: RequestHandler = (event) => {
	requireAuth(event);
	if (!killProject(event.params.id)) throw error(404, 'Project not found');
	return json({ ok: true });
};
