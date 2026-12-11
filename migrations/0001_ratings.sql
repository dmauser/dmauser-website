-- Star ratings for blog posts. One row per (post, anonymous browser id).
CREATE TABLE IF NOT EXISTS ratings (
  post       TEXT    NOT NULL,
  voter      TEXT    NOT NULL,
  ip_hash    TEXT    NOT NULL,              -- salted SHA-256 of the IP, never the IP itself
  stars      INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  updated_at INTEGER NOT NULL,              -- Unix time in milliseconds
  PRIMARY KEY (post, voter)
);

CREATE INDEX IF NOT EXISTS ratings_ip_time ON ratings (ip_hash, updated_at);
CREATE INDEX IF NOT EXISTS ratings_post_ip ON ratings (post, ip_hash);
