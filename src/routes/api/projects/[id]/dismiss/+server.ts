import { json, error } from '@sveltejs/kit';
import { requireAuth } from '$lib/server/auth';
import { dismissProject } from '$lib/server/db';
import type { RequestHandler } from './$types';

export const DELETE: RequestHandler = (event) => {
	requireAuth(event);
	if (!dismissProject(event.params.id)) throw error(404, 'Project not found or not dead');
	return json({ ok: true });
};
