import type { Backend, Memo } from "./interface.ts";
import { now } from "../util.ts";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meme (
  id       VARCHAR(16) PRIMARY KEY,
  summary  TEXT NOT NULL,
  detail   TEXT,
  keywords TEXT,
  category VARCHAR(64),
  status   VARCHAR(16) NOT NULL DEFAULT 'active',
  created  VARCHAR(32) NOT NULL,
  updated  VARCHAR(32) NOT NULL,
  comments JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
`;

export class MysqlBackend implements Backend {
  private pool: any;

  constructor(private dsn: string) {}

  async init(): Promise<void> {
    const mysql = await import("mysql2/promise");
    this.pool = await mysql.createPool(this.dsn);
    await this.pool.execute(SCHEMA);
  }

  async close(): Promise<void> {
    await this.pool?.end();
  }

  async nextId(): Promise<string> {
    const d = new Date();
    const yyyy = String(d.getFullYear());
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const prefix = `${yyyy}${mm}.`;

    const [rows] = await this.pool.execute(
      `SELECT MAX(CAST(SUBSTRING(id, 8) AS UNSIGNED)) as max_seq FROM meme WHERE id LIKE ?`,
      [`${prefix}%`]
    );
    const seq = ((rows as any)[0]?.max_seq ?? 0) + 1;
    return `${prefix}${String(seq).padStart(4, "0")}`;
  }

  async insert(memo: Memo): Promise<void> {
    await this.pool.execute(
      `INSERT INTO meme (id, summary, detail, keywords, category, status, created, updated, comments)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [memo.id, memo.summary, memo.detail, memo.keywords, memo.category, memo.status, memo.created, memo.updated, memo.comments]
    );
  }

  async update(id: string, fields: Partial<Memo>): Promise<void> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    for (const [k, v] of Object.entries(fields)) {
      if (v !== undefined) {
        sets.push(`${k} = ?`);
        vals.push(v);
      }
    }
    if (sets.length === 0) return;
    vals.push(id);
    await this.pool.execute(`UPDATE meme SET ${sets.join(", ")} WHERE id = ?`, vals);
  }

  async findById(id: string): Promise<Memo | null> {
    const [rows] = await this.pool.execute(`SELECT * FROM meme WHERE id = ?`, [id]);
    const arr = rows as Memo[];
    if (arr.length === 0) return null;
    const m = arr[0];
    m.comments = typeof m.comments === "string" ? m.comments : JSON.stringify(m.comments);
    return m;
  }

  async search(opts: {
    query?: string;
    category?: string;
    includeDeprecated?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<Memo[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (!opts.includeDeprecated) {
      conditions.push("status = 'active'");
    }
    if (opts.category) {
      conditions.push("category = ?");
      params.push(opts.category);
    }
    if (opts.query) {
      conditions.push("(summary LIKE ? OR detail LIKE ? OR keywords LIKE ?)");
      const q = `%${opts.query}%`;
      params.push(q, q, q);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    params.push(opts.limit ?? 20);
    params.push(opts.offset ?? 0);

    const [rows] = await this.pool.execute(
      `SELECT * FROM meme ${where} ORDER BY created DESC LIMIT ? OFFSET ?`,
      params
    );
    return (rows as Memo[]).map((m) => ({
      ...m,
      comments: typeof m.comments === "string" ? m.comments : JSON.stringify(m.comments),
    }));
  }
}
