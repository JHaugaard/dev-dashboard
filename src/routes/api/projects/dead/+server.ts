import { json } from '@sveltejs/kit';
import { requireAuth } from '$lib/server/auth';
import { getDeadProjects } from '$lib/server/db';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = (event) => {
	requireAuth(event);
	return json(getDeadProjects());
};
