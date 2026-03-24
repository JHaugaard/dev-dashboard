import { json, error } from '@sveltejs/kit';
import { requireAuth } from '$lib/server/auth';
import { getBoardProjects, createProject } from '$lib/server/db';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = (event) => {
	requireAuth(event);
	return json(getBoardProjects());
};

export const POST: RequestHandler = async (event) => {
	requireAuth(event);
	const { name } = await event.request.json();
	if (!name || typeof name !== 'string' || !name.trim()) {
		throw error(400, 'Name is required');
	}
	const result = createProject(name);
	if (result.error === 'exists') {
		throw error(409, `Project already exists (${result.existingStatus})`);
	}
	return json(result.project, { status: 201 });
};
