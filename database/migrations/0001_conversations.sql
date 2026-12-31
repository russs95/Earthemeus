-- Private conversations with the authors. Text keeps its case, and comparisons respect it,
-- so earth and Earth stay distinct. All times are UTC.

CREATE TABLE conversations_tb (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  channel ENUM('private_chat') NOT NULL,
  scope ENUM('private') NOT NULL DEFAULT 'private',
  provider VARCHAR(32) NOT NULL,
  model VARCHAR(100) NOT NULL,
  effort VARCHAR(16) NOT NULL,
  context_sha256 CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  approved_by_both_authors BOOLEAN NOT NULL,
  documents JSON NOT NULL COMMENT 'Path, revision, approval and hash of every draft she was given',
  started_at DATETIME(3) NOT NULL,
  PRIMARY KEY (id),
  KEY started_at_idx (started_at)
) ENGINE = InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs;

-- The page has no accounts yet, so a message from an author does not say which one.
CREATE TABLE messages_tb (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  conversation_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  position INT UNSIGNED NOT NULL,
  speaker ENUM('author', 'earthemeus', 'mock') NOT NULL,
  text MEDIUMTEXT NOT NULL,
  call_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL COMMENT 'The call in data/ledger.jsonl. Null for an author',
  model VARCHAR(100) NULL,
  outcome ENUM('complete', 'cut_off', 'refused') NULL,
  cost_usd DECIMAL(12, 8) NULL,
  created_at DATETIME(3) NOT NULL COMMENT 'When the author sent the message this belongs to',
  PRIMARY KEY (id),
  UNIQUE KEY conversation_position_uq (conversation_id, position),
  UNIQUE KEY call_uq (call_id),
  CONSTRAINT messages_conversation_fk FOREIGN KEY (conversation_id) REFERENCES conversations_tb (id),
  CONSTRAINT messages_reply_ck CHECK (
    (speaker = 'author' AND call_id IS NULL AND model IS NULL AND outcome IS NULL AND cost_usd IS NULL)
    OR (speaker <> 'author' AND call_id IS NOT NULL AND model IS NOT NULL AND outcome IS NOT NULL AND cost_usd IS NOT NULL)
  )
) ENGINE = InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs;
