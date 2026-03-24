import Database from 'better-sqlite3';
import { env } from '$env/dynamic/private';

const DB_PATH = env.DB_PATH || 'dev-dashboard.db';
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'spark' CHECK(status IN ('spark','active','live','parked','dead')),
    created_at INTEGER NOT NULL,
    last_touched_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    content TEXT NOT NULL CHECK(length(content) <= 500),
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_notes_project ON notes(project_id, created_at DESC);
`);

const dbVersion = (db.pragma('user_version', { simple: true }) as number);

// Migration 1: expand notes.content limit from 280 to 500
if (dbVersion < 1) {
  db.exec(`
    CREATE TABLE notes_new (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      content TEXT NOT NULL CHECK(length(content) <= 500),
      created_at INTEGER NOT NULL
    );
    INSERT OR IGNORE INTO notes_new SELECT * FROM notes;
    DROP TABLE notes;
    ALTER TABLE notes_new RENAME TO notes;
    CREATE INDEX IF NOT EXISTS idx_notes_project ON notes(project_id, created_at DESC);
    PRAGMA user_version = 1;
  `);
}

// Migration 2: add 'live' status to projects CHECK constraint
if (dbVersion < 2) {
  db.exec(`
    CREATE TABLE projects_new (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'spark' CHECK(status IN ('spark','active','live','parked','dead')),
      created_at INTEGER NOT NULL,
      last_touched_at INTEGER NOT NULL
    );
    INSERT INTO projects_new SELECT * FROM projects;
    DROP TABLE projects;
    ALTER TABLE projects_new RENAME TO projects;
    PRAGMA user_version = 2;
  `);
}

const stmts = {
	boardProjects: db.prepare(`
    SELECT p.*, (SELECT COUNT(*) FROM notes WHERE project_id = p.id) as note_count
    FROM projects p
    WHERE status != 'dead'
    ORDER BY
      CASE status WHEN 'active' THEN 1 WHEN 'spark' THEN 2 WHEN 'live' THEN 3 WHEN 'parked' THEN 4 END,
      last_touched_at DESC
  `),
	deadProjects: db.prepare(`
    SELECT p.*, (SELECT COUNT(*) FROM notes WHERE project_id = p.id) as note_count
    FROM projects p
    WHERE status = 'dead'
    ORDER BY last_touched_at DESC
  `),
	getProject: db.prepare('SELECT * FROM projects WHERE id = ?'),
	findByName: db.prepare('SELECT * FROM projects WHERE LOWER(name) = LOWER(?)'),
	insertProject: db.prepare(
		'INSERT INTO projects (id, name, status, created_at, last_touched_at) VALUES (?, ?, ?, ?, ?)'
	),
	updateStatus: db.prepare('UPDATE projects SET status = ? WHERE id = ?'),
	killProject: db.prepare("UPDATE projects SET status = 'dead' WHERE id = ? AND status != 'dead'"),
	resurrectProject: db.prepare(
		"UPDATE projects SET status = 'parked' WHERE id = ? AND status = 'dead'"
	),
	dismissProject: db.prepare("DELETE FROM projects WHERE id = ? AND status = 'dead'"),
	getNotes: db.prepare(
		'SELECT * FROM notes WHERE project_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?'
	),
	countNotes: db.prepare('SELECT COUNT(*) as count FROM notes WHERE project_id = ?'),
	insertNote: db.prepare('INSERT INTO notes (id, project_id, content, created_at) VALUES (?, ?, ?, ?)'),
	touchProject: db.prepare('UPDATE projects SET last_touched_at = ? WHERE id = ?'),
	updateProjectName: db.prepare('UPDATE projects SET name = ? WHERE id = ?'),
	updateNote: db.prepare('UPDATE notes SET content = ? WHERE id = ?'),
	deleteNote: db.prepare('DELETE FROM notes WHERE id = ?')
};

const STATUS_CYCLE: Record<string, string> = {
	spark: 'active',
	active: 'live',
	live: 'parked',
	parked: 'spark'
};

import type { Project, Note } from '$lib/types';

export function getBoardProjects(): Project[] {
	return stmts.boardProjects.all() as Project[];
}

export function getDeadProjects(): Project[] {
	return stmts.deadProjects.all() as Project[];
}

export function getProject(id: string): Project | undefined {
	return stmts.getProject.get(id) as Project | undefined;
}

export function createProject(name: string): { project?: Project; error?: string; existingStatus?: string } {
	const existing = stmts.findByName.get(name) as Project | undefined;
	if (existing) {
		return { error: 'exists', existingStatus: existing.status };
	}
	const id = crypto.randomUUID();
	const now = Date.now();
	stmts.insertProject.run(id, name.trim(), 'spark', now, now);
	return { project: stmts.getProject.get(id) as Project };
}

export function cycleStatus(id: string): string | null {
	const project = stmts.getProject.get(id) as Project | undefined;
	if (!project || project.status === 'dead') return null;
	const next = STATUS_CYCLE[project.status];
	if (!next) return null;
	stmts.updateStatus.run(next, id);
	return next;
}

export function killProject(id: string): boolean {
	return stmts.killProject.run(id).changes > 0;
}

export function resurrectProject(id: string): boolean {
	return stmts.resurrectProject.run(id).changes > 0;
}

export function dismissProject(id: string): boolean {
	return stmts.dismissProject.run(id).changes > 0;
}

export function getNotes(projectId: string, limit = 5, offset = 0): Note[] {
	return stmts.getNotes.all(projectId, limit, offset) as Note[];
}

export function getNoteCount(projectId: string): number {
	return (stmts.countNotes.get(projectId) as { count: number }).count;
}

export function updateProjectName(id: string, name: string): { project?: Project; error?: string } {
	const existing = stmts.findByName.get(name) as Project | undefined;
	if (existing && existing.id !== id) {
		return { error: 'exists' };
	}
	stmts.updateProjectName.run(name.trim(), id);
	return { project: stmts.getProject.get(id) as Project };
}

export function updateNote(id: string, content: string): Note | undefined {
	stmts.updateNote.run(content, id);
	return db.prepare('SELECT * FROM notes WHERE id = ?').get(id) as Note | undefined;
}

export function deleteNote(id: string): boolean {
	return stmts.deleteNote.run(id).changes > 0;
}

export const addNote = db.transaction((projectId: string, content: string): Note => {
	const id = crypto.randomUUID();
	const now = Date.now();
	stmts.insertNote.run(id, projectId, content, now);
	stmts.touchProject.run(now, projectId);
	return { id, project_id: projectId, content, created_at: now };
});
