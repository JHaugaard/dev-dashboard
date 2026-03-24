-- dev-dashboard: Initial schema
-- Target: standalone Postgres 16 on VPS8 (port 5433, schema: _devdashboard)
-- Run via: dbmate up  (or psql -f this file)
-- Isolation model: schema-per-project inside the devdashboard database

-- migrate:up

-- ── Schema ──────────────────────────────────────────────────────────────────
CREATE SCHEMA IF NOT EXISTS _devdashboard;

-- ── Role ────────────────────────────────────────────────────────────────────
-- Run as superuser (postgres) once:
--   CREATE ROLE _devdashboard_role WITH LOGIN PASSWORD '<strong-password>';
--   GRANT USAGE ON SCHEMA _devdashboard TO _devdashboard_role;
--   GRANT ALL ON ALL TABLES IN SCHEMA _devdashboard TO _devdashboard_role;
--   GRANT ALL ON ALL SEQUENCES IN SCHEMA _devdashboard TO _devdashboard_role;
--   ALTER DEFAULT PRIVILEGES IN SCHEMA _devdashboard
--     GRANT ALL ON TABLES TO _devdashboard_role;

-- ── Tables ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS _devdashboard.projects (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT        NOT NULL UNIQUE,
  status        TEXT        NOT NULL DEFAULT 'spark'
                            CHECK (status IN ('spark','active','parked','dead')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_touched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS _devdashboard.notes (
  id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID          NOT NULL REFERENCES _devdashboard.projects(id) ON DELETE CASCADE,
  content     VARCHAR(280)  NOT NULL,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notes_project
  ON _devdashboard.notes(project_id, created_at DESC);

-- ── Views ────────────────────────────────────────────────────────────────────
CREATE OR REPLACE VIEW _devdashboard.board_view AS
  SELECT id, name, status, created_at, last_touched_at
  FROM _devdashboard.projects
  WHERE status != 'dead'
  ORDER BY
    CASE status
      WHEN 'active' THEN 1
      WHEN 'spark'  THEN 2
      WHEN 'parked' THEN 3
    END,
    last_touched_at DESC;

CREATE OR REPLACE VIEW _devdashboard.dead_view AS
  SELECT id, name, status, created_at, last_touched_at
  FROM _devdashboard.projects
  WHERE status = 'dead'
  ORDER BY last_touched_at DESC;

-- ── Functions ────────────────────────────────────────────────────────────────

-- create_project: name → {project} or {error, existingStatus}
CREATE OR REPLACE FUNCTION _devdashboard.create_project(p_name TEXT)
RETURNS JSONB LANGUAGE plpgsql AS $$
DECLARE
  existing RECORD;
  new_row  _devdashboard.projects%ROWTYPE;
BEGIN
  SELECT * INTO existing
  FROM _devdashboard.projects
  WHERE LOWER(name) = LOWER(p_name);

  IF FOUND THEN
    RETURN jsonb_build_object('error', 'exists', 'status', existing.status);
  END IF;

  INSERT INTO _devdashboard.projects(name)
  VALUES (TRIM(p_name))
  RETURNING * INTO new_row;

  RETURN jsonb_build_object('project', row_to_json(new_row));
END;
$$;

-- cycle_status: spark→active→parked→spark (dead is a separate deliberate exit)
CREATE OR REPLACE FUNCTION _devdashboard.cycle_status(p_project_id UUID)
RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  cur_status TEXT;
  next_status TEXT;
BEGIN
  SELECT status INTO cur_status
  FROM _devdashboard.projects
  WHERE id = p_project_id;

  IF NOT FOUND THEN RAISE EXCEPTION 'Project not found'; END IF;
  IF cur_status = 'dead' THEN RAISE EXCEPTION 'Cannot cycle a dead project'; END IF;

  next_status := CASE cur_status
    WHEN 'spark'  THEN 'active'
    WHEN 'active' THEN 'parked'
    WHEN 'parked' THEN 'spark'
  END;

  UPDATE _devdashboard.projects
  SET status = next_status
  WHERE id = p_project_id;

  RETURN next_status;
END;
$$;

-- kill_project: move to dead
CREATE OR REPLACE FUNCTION _devdashboard.kill_project(p_project_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  UPDATE _devdashboard.projects
  SET status = 'dead'
  WHERE id = p_project_id AND status != 'dead';
END;
$$;

-- resurrect_project: dead → parked
CREATE OR REPLACE FUNCTION _devdashboard.resurrect_project(p_project_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  UPDATE _devdashboard.projects
  SET status = 'parked'
  WHERE id = p_project_id AND status = 'dead';
END;
$$;

-- dismiss_project: hard DELETE (cascades to notes)
CREATE OR REPLACE FUNCTION _devdashboard.dismiss_project(p_project_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM _devdashboard.projects
  WHERE id = p_project_id AND status = 'dead';
END;
$$;

-- add_note: insert note + update last_touched_at atomically
CREATE OR REPLACE FUNCTION _devdashboard.add_note(
  p_project_id  UUID,
  p_content     VARCHAR(280)
)
RETURNS JSONB LANGUAGE plpgsql AS $$
DECLARE
  new_note _devdashboard.notes%ROWTYPE;
BEGIN
  INSERT INTO _devdashboard.notes(project_id, content)
  VALUES (p_project_id, p_content)
  RETURNING * INTO new_note;

  UPDATE _devdashboard.projects
  SET last_touched_at = now()
  WHERE id = p_project_id;

  RETURN row_to_json(new_note);
END;
$$;

-- migrate:down
DROP SCHEMA _devdashboard CASCADE;
