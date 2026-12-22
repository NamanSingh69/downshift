CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  data TEXT NOT NULL
);

-- Contact details live only here. Nothing that serves a public page reads this table.
CREATE TABLE leads (
  report_id TEXT NOT NULL REFERENCES reports(id),
  kind TEXT NOT NULL,
  email TEXT NOT NULL,
  company TEXT,
  role TEXT,
  spend_band TEXT,
  emailed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (report_id, kind, email)
);

CREATE TABLE counters (
  key TEXT NOT NULL,
  slot INTEGER NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (key, slot)
);
