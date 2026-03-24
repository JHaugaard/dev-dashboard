import { json, error } from '@sveltejs/kit';
import { requireAuth } from '$lib/server/auth';
import { getProject, updateProjectName } from '$lib/server/db';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = (event) => {
	requireAuth(event);
	const project = getProject(event.params.id);
	if (!project) throw error(404, 'Project not found');
	return json(project);
};

export const PATCH: RequestHandler = async (event) => {
	requireAuth(event);
	const { name } = await event.request.json();
	if (!name || typeof name !== 'string' || !name.trim()) {
		throw error(400, 'Name is required');
	}
	const result = updateProjectName(event.params.id, name.trim());
	if (result.error === 'exists') {
		throw error(409, 'A project with that name already exists');
	}
	if (!result.project) throw error(404, 'Project not found');
	return json(result.project);
};
