import { json, error } from '@sveltejs/kit';
import { requireAuth } from '$lib/server/auth';
import { resurrectProject } from '$lib/server/db';
import type { RequestHandler } from './$types';

export const PATCH: RequestHandler = (event) => {
	requireAuth(event);
	if (!resurrectProject(event.params.id)) throw error(404, 'Project not found or not dead');
	return json({ ok: true });
};
