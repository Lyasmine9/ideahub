// db.js — Production-grade SQLite setup matching PDF §10-11 exactly
const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'ideahub.db');
const db = new Database(dbPath);

// Reliability, integrity, and concurrency settings
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('busy_timeout = 5000');

db.exec(`
  -- 1. USERS (PDF §10)
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE COLLATE NOCASE
                  CHECK (length(trim(username)) >= 2),
    email         TEXT NOT NULL UNIQUE COLLATE NOCASE
                  CHECK (instr(email, '@') > 1),
    password_hash TEXT NOT NULL
                  CHECK (length(password_hash) > 0),
    full_name     TEXT,
    bio           TEXT,
    avatar_url    TEXT,
    role          TEXT NOT NULL DEFAULT 'member'
                  CHECK (role IN ('member', 'admin')),
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Enforce single owner/admin account at DB level (PDF §4, §17)
  CREATE UNIQUE INDEX IF NOT EXISTS idx_users_single_admin
    ON users(role) WHERE role = 'admin';

  -- 2. IDEAS (PDF §10)
  CREATE TABLE IF NOT EXISTS ideas (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id          INTEGER NOT NULL,
    title            TEXT NOT NULL
                     CHECK (length(trim(title)) > 0),
    description      TEXT NOT NULL
                     CHECK (length(trim(description)) > 0),
    category         TEXT NOT NULL
                     CHECK (category IN ('project', 'event', 'improvement')),
    status           TEXT NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'approved', 'rejected', 'archived')),
    is_featured      INTEGER NOT NULL DEFAULT 0
                     CHECK (is_featured IN (0, 1)),
    rejection_reason TEXT,
    created_at       TEXT NOT NULL DEFAULT (datetime('now')),
    published_at     TEXT,
    updated_at       TEXT NOT NULL DEFAULT (datetime('now')),

    -- Only approved ideas can be featured (BR10)
    CHECK (is_featured = 0 OR status = 'approved'),
    -- Rejected ideas must include a rejection reason (BR12)
    CHECK (status != 'rejected' OR (rejection_reason IS NOT NULL AND length(trim(rejection_reason)) > 0)),

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  -- 3. VOTES (PDF §10-11)
  CREATE TABLE IF NOT EXISTS votes (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL,
    idea_id    INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),

    -- One vote per user per idea (BR06, §11)
    UNIQUE (user_id, idea_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (idea_id) REFERENCES ideas(id) ON DELETE CASCADE
  );

  -- 4. COMMENTS (PDF §10-11)
  CREATE TABLE IF NOT EXISTS comments (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL,
    idea_id    INTEGER NOT NULL,
    content    TEXT NOT NULL
               CHECK (length(trim(content)) > 0),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (idea_id) REFERENCES ideas(id) ON DELETE CASCADE
  );

  -- Performance indexes (NFR: Performance)
  CREATE INDEX IF NOT EXISTS idx_ideas_public_feed
    ON ideas(status, is_featured DESC, published_at DESC);
  CREATE INDEX IF NOT EXISTS idx_ideas_category
    ON ideas(status, category);
  CREATE INDEX IF NOT EXISTS idx_ideas_author
    ON ideas(user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_votes_idea
    ON votes(idea_id);
  CREATE INDEX IF NOT EXISTS idx_comments_idea
    ON comments(idea_id, created_at ASC);

  -- Automatic updated_at maintenance
  CREATE TRIGGER IF NOT EXISTS trg_ideas_updated_at
  AFTER UPDATE ON ideas
  FOR EACH ROW
  WHEN NEW.updated_at = OLD.updated_at
  BEGIN
    UPDATE ideas SET updated_at = datetime('now') WHERE id = NEW.id;
  END;

  CREATE TRIGGER IF NOT EXISTS trg_comments_updated_at
  AFTER UPDATE ON comments
  FOR EACH ROW
  WHEN NEW.updated_at = OLD.updated_at
  BEGIN
    UPDATE comments SET updated_at = datetime('now') WHERE id = NEW.id;
  END;
`);

module.exports = db;