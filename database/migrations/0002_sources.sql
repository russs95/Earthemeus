-- What she may read from and cite. A changed source becomes a new version, and earlier ones remain,
-- so that an old citation still opens the words it was made from.

CREATE TABLE sources_tb (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  kind ENUM('book', 'dialogue') NOT NULL,
  scope ENUM('public', 'private') NOT NULL,
  title VARCHAR(300) NOT NULL,
  authors VARCHAR(300) NOT NULL,
  rights VARCHAR(300) NOT NULL,
  url VARCHAR(500) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY slug_uq (slug)
) ENGINE = InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs;

CREATE TABLE source_versions_tb (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  source_id INT UNSIGNED NOT NULL,
  revision VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  sha256 CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'Of every passage in order',
  approved_by JSON NOT NULL COMMENT 'The authors who approved this import',
  imported_at DATETIME(3) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY source_revision_uq (source_id, revision),
  CONSTRAINT source_versions_source_fk FOREIGN KEY (source_id) REFERENCES sources_tb (id)
) ENGINE = InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs;

CREATE TABLE passages_tb (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  version_id INT UNSIGNED NOT NULL,
  position INT UNSIGNED NOT NULL COMMENT 'Reading order within the version, from 1',
  section VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'Chapter file, or part of a dialogue',
  section_title VARCHAR(300) NOT NULL,
  anchor VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  kind ENUM('paragraph', 'note', 'turn') NOT NULL,
  speaker VARCHAR(100) NULL COMMENT 'Who said it, in a dialogue',
  note_to VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NULL COMMENT 'Anchor of the paragraph a note belongs to',
  url VARCHAR(500) NOT NULL,
  text MEDIUMTEXT NOT NULL,
  -- The words are kept exactly. This copy ignores case and accents, for searching alone.
  search_text MEDIUMTEXT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci GENERATED ALWAYS AS (text) STORED,
  PRIMARY KEY (id),
  UNIQUE KEY version_position_uq (version_id, position),
  UNIQUE KEY version_anchor_uq (version_id, section, anchor),
  FULLTEXT KEY search_ft (search_text),
  CONSTRAINT passages_version_fk FOREIGN KEY (version_id) REFERENCES source_versions_tb (id),
  CONSTRAINT passages_speaker_ck CHECK ((kind = 'turn') = (speaker IS NOT NULL))
) ENGINE = InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs;
