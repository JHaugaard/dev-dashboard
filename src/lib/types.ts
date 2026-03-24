export type ProjectStatus = 'spark' | 'active' | 'live' | 'parked' | 'dead';

export type Project = {
	id: string;
	name: string;
	status: ProjectStatus;
	created_at: number;
	last_touched_at: number;
	note_count: number;
};

export type Note = {
	id: string;
	project_id: string;
	content: string;
	created_at: number;
};
