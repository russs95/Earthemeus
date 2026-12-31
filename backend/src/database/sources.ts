import mysql, { type Pool, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';
import { digest, type Edition, type Passage } from '../sources/passage.ts';
import { options, type Access } from './connection.ts';

export interface Changes {
  added: string[];
  removed: string[];
  changed: string[];
}

export interface Found extends Passage {
  source: string;
  revision: string;
  scope: 'public' | 'private';
}

/** What a caller may read. Nothing that could reach the public may ever ask for 'private'. */
export type Audience = 'public' | 'private';

const COLUMNS = `s.slug AS source, s.scope, v.revision, p.section, p.section_title, p.anchor, p.kind, p.speaker, p.note_to, p.url, p.text
  FROM passages_tb p JOIN source_versions_tb v ON v.id = p.version_id JOIN sources_tb s ON s.id = v.source_id`;

const found = (row: RowDataPacket): Found => ({
  source: row.source, scope: row.scope, revision: row.revision, section: row.section, sectionTitle: row.section_title,
  anchor: row.anchor, kind: row.kind, url: row.url, text: row.text,
  ...(row.speaker !== null && { speaker: row.speaker }), ...(row.note_to !== null && { noteTo: row.note_to }),
});

export class SourceStore {
  readonly #pool: Pool;

  constructor(access: Access) {
    this.#pool = mysql.createPool({ ...options(access), connectionLimit: 4 });
  }

  /** Saves the whole edition or nothing. Importing the same one again changes nothing. */
  async importEdition(edition: Edition): Promise<{ imported: boolean; changes: Changes | null }> {
    const { source, revision, approvedBy, passages } = edition;
    if (!approvedBy.length) throw new Error(`No author has approved importing ${source.slug}. An author adds their name to approved_by in its manifest.`);
    const sha = digest(passages);
    const connection = await this.#pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute(
        `INSERT INTO sources_tb (slug, kind, scope, title, authors, rights, url) SELECT ?, ?, ?, ?, ?, ?, ?
          WHERE NOT EXISTS (SELECT 1 FROM sources_tb WHERE slug = ?)`,
        [source.slug, source.kind, source.scope, source.title, source.authors, source.rights, source.url, source.slug],
      );
      const [[held]] = await connection.execute<RowDataPacket[]>('SELECT id, scope FROM sources_tb WHERE slug = ?', [source.slug]);
      if (held!.scope !== source.scope) throw new Error(`${source.slug} is held as ${held!.scope}. An import cannot change who may read it.`);
      const [versions] = await connection.execute<RowDataPacket[]>('SELECT id, revision, sha256 FROM source_versions_tb WHERE source_id = ? ORDER BY id', [held!.id]);
      const same = versions.find((version) => version.revision === revision);
      if (same) {
        if (same.sha256 !== sha) throw new Error(`${source.slug} at ${revision} was imported with different text. Its earlier wording is kept, so nothing was changed.`);
        await connection.rollback();
        connection.release();
        return { imported: false, changes: null };
      }
      const [version] = await connection.execute<ResultSetHeader>(
        'INSERT INTO source_versions_tb (source_id, revision, sha256, approved_by, imported_at) VALUES (?, ?, ?, ?, ?)',
        [held!.id, revision, sha, JSON.stringify(approvedBy), new Date()],
      );
      for (const [i, p] of passages.entries()) {
        await connection.execute(
          `INSERT INTO passages_tb (version_id, position, section, section_title, anchor, kind, speaker, note_to, url, text)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [version.insertId, i + 1, p.section, p.sectionTitle, p.anchor, p.kind, p.speaker ?? null, p.noteTo ?? null, p.url, p.text],
        );
      }
      const previous = versions.at(-1);
      let changes: Changes | null = null;
      if (previous) {
        const [old] = await connection.execute<RowDataPacket[]>('SELECT section, anchor, text FROM passages_tb WHERE version_id = ?', [previous.id]);
        const name = (p: { section: string; anchor: string }) => `${p.section}#${p.anchor}`;
        const before = new Map(old.map((row) => [name(row as RowDataPacket & Passage), row.text as string]));
        const now = new Map(passages.map((p) => [name(p), p.text]));
        changes = {
          added: [...now.keys()].filter((key) => !before.has(key)),
          removed: [...before.keys()].filter((key) => !now.has(key)),
          changed: [...now].filter(([key, text]) => before.has(key) && before.get(key) !== text).map(([key]) => key),
        };
      }
      await connection.commit();
      connection.release();
      return { imported: true, changes };
    } catch (error) {
      connection.destroy();
      throw error;
    }
  }

  /** The exact words a citation was made from, whatever has been imported since. */
  async passage(audience: Audience, source: string, revision: string, section: string, anchor: string): Promise<Found | undefined> {
    const [rows] = await this.#pool.execute<RowDataPacket[]>(
      `SELECT ${COLUMNS} WHERE s.slug = ? AND v.revision = ? AND p.section = ? AND p.anchor = ? AND (s.scope = 'public' OR ? = 'private')`,
      [source, revision, section, anchor, audience],
    );
    return rows[0] && found(rows[0]);
  }

  /**
   * Searches the latest version of each source the audience may read. Case is ignored, except that
   * earth (the ground) and Earth (the planet) rank passages using the same sense above the other.
   */
  async search(audience: Audience, question: string, limit = 5): Promise<Found[]> {
    const senses = [...new Set(question.match(/\b[Ee]arth\b/g) ?? [])];
    const order = [...senses.map(() => "REGEXP_LIKE(p.text, ?, 'c') DESC"), 'MATCH (p.search_text) AGAINST (?) DESC', 'p.id'];
    const [rows] = await this.#pool.query<RowDataPacket[]>(
      `SELECT ${COLUMNS}
        WHERE MATCH (p.search_text) AGAINST (?) AND (s.scope = 'public' OR ? = 'private')
          AND v.id = (SELECT MAX(latest.id) FROM source_versions_tb latest WHERE latest.source_id = s.id)
        ORDER BY ${order.join(', ')}
        LIMIT ?`,
      [question, audience, ...senses.map((sense) => `\\b${sense}\\b`), question, limit],
    );
    return rows.map(found);
  }

  close(): Promise<void> {
    return this.#pool.end();
  }
}
