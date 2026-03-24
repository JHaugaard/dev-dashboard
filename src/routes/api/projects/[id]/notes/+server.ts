import { json, error } from '@sveltejs/kit';
import { requireAuth } from '$lib/server/auth';
import { getNotes, getNoteCount, addNote } from '$lib/server/db';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = (event) => {
	requireAuth(event);
	const limit = Number(event.url.searchParams.get('limit')) || 5;
	const offset = Number(event.url.searchParams.get('offset')) || 0;
	const projectId = event.params.id;
	const notes = getNotes(projectId, limit, offset);
	const total = getNoteCount(projectId);
	return json({ notes, total, hasMore: offset + notes.length < total });
};

export const POST: RequestHandler = async (event) => {
	requireAuth(event);
	const { content } = await event.request.json();
	if (!content || typeof content !== 'string' || !content.trim()) {
		throw error(400, 'Content is required');
	}
	if (content.length > 280) {
		throw error(400, 'Content must be 280 characters or less');
	}
	const note = addNote(event.params.id, content.trim());
	return json(note, { status: 201 });
};
