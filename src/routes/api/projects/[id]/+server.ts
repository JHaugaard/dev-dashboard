import { json, error } from '@sveltejs/kit';
import { requireAuth } from '$lib/server/auth';
import { getProject } from '$lib/server/db';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = (event) => {
	requireAuth(event);
	const project = getProject(event.params.id);
	if (!project) throw error(404, 'Project not found');
	return json(project);
};
