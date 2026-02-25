import { Database } from "bun:sqlite";
import type { Backend, Memo } from "./interface.ts";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meme (
  id       TEXT PRIMARY KEY,
  summary  TEXT NOT NULL,
  detail   TEXT,
  keywords TEXT,
  category TEXT,
  status   TEXT NOT NULL DEFAULT 'active',
  created  TEXT NOT NULL,
  updated  TEXT NOT NULL,
  comments TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX IF NOT EXISTS idx_meme_status ON meme(status);
CREATE INDEX IF NOT EXISTS idx_meme_category ON meme(category);
`;

export class SqliteBackend implements Backend {
  private db: Database;

  constructor(private path: string) {
    this.db = new Database(path, { create: true });
  }

  async init(): Promise<void> {
    this.db.exec("PRAGMA journal_mode=WAL;");
    this.db.exec(SCHEMA);
  }

  async close(): Promise<void> {
    this.db.close();
  }

  async nextId(): Promise<string> {
    const now = new Date();
    const yyyy = String(now.getFullYear());
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const prefix = `${yyyy}${mm}.`;

    const row = this.db
      .query<{ max_seq: number | null }, []>(
        `SELECT MAX(CAST(SUBSTR(id, 8) AS INTEGER)) as max_seq FROM meme WHERE id LIKE '${prefix}%'`
      )
      .get();

    const seq = (row?.max_seq ?? 0) + 1;
    return `${prefix}${String(seq).padStart(4, "0")}`;
  }

  async insert(memo: Memo): Promise<void> {
    this.db
      .query(
        `INSERT INTO meme (id, summary, detail, keywords, category, status, created, updated, comments)
         VALUES ($id, $summary, $detail, $keywords, $category, $status, $created, $updated, $comments)`
      )
      .run({
        $id: memo.id,
        $summary: memo.summary,
        $detail: memo.detail,
        $keywords: memo.keywords,
        $category: memo.category,
        $status: memo.status,
        $created: memo.created,
        $updated: memo.updated,
        $comments: memo.comments,
      });
  }

  async update(id: string, fields: Partial<Memo>): Promise<void> {
    const sets: string[] = [];
    const params: Record<string, unknown> = { $id: id };
    for (const [k, v] of Object.entries(fields)) {
      if (v !== undefined) {
        sets.push(`${k} = $${k}`);
        params[`$${k}`] = v;
      }
    }
    if (sets.length === 0) return;
    this.db.query(`UPDATE meme SET ${sets.join(", ")} WHERE id = $id`).run(params);
  }

  async findById(id: string): Promise<Memo | null> {
    return (
      this.db.query<Memo, [string]>(`SELECT * FROM meme WHERE id = ?`).get(id) ?? null
    );
  }

  async search(opts: {
    query?: string;
    category?: string;
    includeDeprecated?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<Memo[]> {
    const conditions: string[] = [];
    const params: Record<string, unknown> = {};

    if (!opts.includeDeprecated) {
      conditions.push("status = 'active'");
    }
    if (opts.category) {
      conditions.push("category = $category");
      params.$category = opts.category;
    }
    if (opts.query) {
      conditions.push(
        "(summary LIKE $q OR detail LIKE $q OR keywords LIKE $q)"
      );
      params.$q = `%${opts.query}%`;
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const limit = opts.limit ?? 20;
    const offset = opts.offset ?? 0;

    return this.db
      .query<Memo, Record<string, unknown>>(
        `SELECT * FROM meme ${where} ORDER BY created DESC LIMIT ${limit} OFFSET ${offset}`
      )
      .all(params);
  }
}
