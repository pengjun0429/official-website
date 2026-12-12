CREATE TABLE site_maintenance_settings (
  id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
  is_enabled INTEGER NOT NULL DEFAULT 0 CHECK (is_enabled IN (0, 1)),
  ends_at TEXT,
  updated_by TEXT,
  updated_by_name TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
