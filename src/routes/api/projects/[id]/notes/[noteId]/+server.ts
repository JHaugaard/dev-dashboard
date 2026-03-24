import { json, error } from '@sveltejs/kit';
import { requireAuth } from '$lib/server/auth';
import { updateNote, deleteNote } from '$lib/server/db';
import type { RequestHandler } from './$types';

export const PATCH: RequestHandler = async (event) => {
	requireAuth(event);
	const { content } = await event.request.json();
	if (!content || typeof content !== 'string' || !content.trim()) {
		throw error(400, 'Content is required');
	}
	if (content.length > 500) {
		throw error(400, 'Content must be 500 characters or less');
	}
	const note = updateNote(event.params.noteId, content.trim());
	if (!note) throw error(404, 'Note not found');
	return json(note);
};

export const DELETE: RequestHandler = (event) => {
	requireAuth(event);
	const deleted = deleteNote(event.params.noteId);
	if (!deleted) throw error(404, 'Note not found');
	return new Response(null, { status: 204 });
};
