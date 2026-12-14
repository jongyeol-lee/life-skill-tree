-- SQLite design v0.1. Enable foreign_keys on every connection.
PRAGMA foreign_keys=ON;
CREATE TABLE users(id TEXT PRIMARY KEY NOT NULL, token_hash TEXT NOT NULL UNIQUE, alias TEXT NOT NULL, target_role TEXT NOT NULL, expires_at TEXT NOT NULL);
CREATE TABLE projects(id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE, title TEXT NOT NULL, role TEXT NOT NULL, excerpt TEXT NOT NULL, access TEXT NOT NULL CHECK(access IN ('allowed','unknown','blocked')), revision INTEGER NOT NULL DEFAULT 1);
CREATE TABLE categories(id TEXT PRIMARY KEY NOT NULL);
CREATE TABLE skills(id TEXT PRIMARY KEY NOT NULL, category_id TEXT NOT NULL REFERENCES categories, canonical TEXT NOT NULL UNIQUE);
CREATE TABLE experiences(id TEXT PRIMARY KEY NOT NULL, project_id TEXT NOT NULL REFERENCES projects ON DELETE CASCADE, skill_id TEXT NOT NULL REFERENCES skills ON DELETE CASCADE, raw_skill TEXT NOT NULL, actor TEXT NOT NULL, kind TEXT NOT NULL, action TEXT NOT NULL, question TEXT, status TEXT NOT NULL, source TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1);
CREATE TABLE goals(id TEXT PRIMARY KEY NOT NULL, project_id TEXT NOT NULL REFERENCES projects ON DELETE CASCADE, target TEXT NOT NULL, budget_min INTEGER NOT NULL CHECK(budget_min BETWEEN 1 AND 10080), buffer_pct INTEGER NOT NULL CHECK(buffer_pct BETWEEN 0 AND 50), created_at TEXT NOT NULL, hold_reason TEXT);
CREATE TABLE plans(id TEXT PRIMARY KEY NOT NULL, goal_id TEXT NOT NULL REFERENCES goals ON DELETE CASCADE, status TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
CREATE UNIQUE INDEX active_one ON plans(goal_id) WHERE status IN ('active','submitted');
CREATE TABLE activities(id TEXT PRIMARY KEY NOT NULL, plan_id TEXT NOT NULL UNIQUE REFERENCES plans ON DELETE CASCADE, title TEXT NOT NULL, base_min INTEGER NOT NULL CHECK(base_min BETWEEN 1 AND 10080), detail_json TEXT NOT NULL CHECK(json_valid(detail_json)));
CREATE TABLE activity_records(activity_id TEXT NOT NULL REFERENCES activities ON DELETE CASCADE, experience_id TEXT NOT NULL REFERENCES experiences ON DELETE CASCADE, record_version INTEGER NOT NULL, PRIMARY KEY(activity_id,experience_id));
CREATE TABLE comparisons(id TEXT PRIMARY KEY NOT NULL, goal_id TEXT NOT NULL REFERENCES goals ON DELETE CASCADE, input_json TEXT NOT NULL CHECK(json_valid(input_json)), output_json TEXT NOT NULL CHECK(json_valid(output_json)), created_at TEXT NOT NULL);
CREATE TABLE results(id TEXT PRIMARY KEY NOT NULL, plan_id TEXT NOT NULL REFERENCES plans ON DELETE CASCADE, summary TEXT NOT NULL, actual_min INTEGER NOT NULL CHECK(actual_min BETWEEN 1 AND 10080), self_checked INTEGER NOT NULL CHECK(self_checked IN (0,1)), created_at TEXT NOT NULL);
CREATE TABLE evidence(id TEXT PRIMARY KEY NOT NULL, project_id TEXT NOT NULL REFERENCES projects ON DELETE CASCADE, result_id TEXT REFERENCES results ON DELETE CASCADE, quote TEXT NOT NULL, start_cp INTEGER, end_cp INTEGER, proof_json TEXT CHECK(proof_json IS NULL OR json_valid(proof_json)), CHECK((result_id IS NULL AND start_cp IS NOT NULL AND end_cp>start_cp AND end_cp IS NOT NULL AND start_cp>=0) OR (result_id IS NOT NULL AND proof_json IS NOT NULL)));
CREATE TABLE experience_evidence(experience_id TEXT NOT NULL REFERENCES experiences ON DELETE CASCADE, evidence_id TEXT NOT NULL REFERENCES evidence ON DELETE CASCADE, PRIMARY KEY(experience_id,evidence_id));
CREATE TABLE history(id TEXT PRIMARY KEY NOT NULL, result_id TEXT NOT NULL UNIQUE REFERENCES results ON DELETE CASCADE, experience_id TEXT NOT NULL UNIQUE REFERENCES experiences ON DELETE CASCADE, created_at TEXT NOT NULL);
-- synthetic seed: for local tests only. Never issue a session for this placeholder hash.
INSERT INTO categories VALUES ('Language'),('Frontend'),('Backend'),('AI_ML'),('Database'),('DevOps'),('Engineering'),('Other');
INSERT INTO skills VALUES ('k1','Backend','FastAPI'),('k2','Engineering','pytest'),('k0','Other','Unmapped');
-- DEMO
INSERT INTO users VALUES('u1','NOT_A_VALID_HASH','새봄','백엔드 개발자','2000-01-01T00:00:00Z');
INSERT INTO projects VALUES('p1','u1','독서 기록 API','개인 개발','저는 FastAPI로 독서 기록 조회 API를 만들었습니다.','allowed',1);
INSERT INTO experiences VALUES('r1','p1','k1','FastAPI','self','apply','독서 기록 조회 API 구현',NULL,'confirmed','manual',2);
INSERT INTO evidence SELECT 'e1',id,NULL,excerpt,0,length(excerpt),NULL FROM projects WHERE id='p1';
INSERT INTO experience_evidence VALUES('r1','e1');
INSERT INTO goals VALUES('g1','p1','pytest',120,25,'2026-12-14T00:00:00Z',NULL);
