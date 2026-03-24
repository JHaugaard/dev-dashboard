import { json, error } from '@sveltejs/kit';
import { requireAuth } from '$lib/server/auth';
import { cycleStatus } from '$lib/server/db';
import type { RequestHandler } from './$types';

export const PATCH: RequestHandler = (event) => {
	requireAuth(event);
	const newStatus = cycleStatus(event.params.id);
	if (!newStatus) throw error(400, 'Cannot cycle status');
	return json({ status: newStatus });
};
