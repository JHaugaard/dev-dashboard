import { env } from '$env/dynamic/private';
import { error, type RequestEvent } from '@sveltejs/kit';

export function requireAuth(event: RequestEvent): void {
	const token = env.BEARER_TOKEN;
	if (!token) throw error(500, 'BEARER_TOKEN not configured');

	const header = event.request.headers.get('authorization');
	if (!header || !header.startsWith('Bearer ')) {
		throw error(401, 'Unauthorized');
	}
	if (header.slice(7) !== token) {
		throw error(401, 'Invalid token');
	}
}
