/**
 * meme4cli opencode plugin — adds meme_write/meme_read/meme_deprecate/meme_amend/meme_comment tools
 *
 * Usage:
 *   1. Copy this file to your project's .opencode/plugins/meme4cli.ts
 *   2. Set MEME4CLI_DB env var (or defaults to .opencode/meme4cli.db)
 *   3. The tools will appear in your agent's tool list
 *
 * Requires: bun runtime (bun:sqlite is built-in)
 */

import type { Plugin } from "@opencode-ai/plugin";
import { tool } from "@opencode-ai/plugin";
import { Database } from "bun:sqlite";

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

let db: Database | null = null;

function getDb(): Database {
  if (!db) {
    const path = process.env.MEME4CLI_DB ?? ".opencode/meme4cli.db";
    db = new Database(path, { create: true });
    db.exec("PRAGMA journal_mode=WAL;");
    db.exec(SCHEMA);
  }
  return db;
}

function ts(): string {
  return new Date().toISOString();
}

function nextId(): string {
  const d = new Date();
  const prefix = `${String(d.getFullYear())}${String(d.getMonth() + 1).padStart(2, "0")}.`;
  const row = getDb()
    .query<{ n: number | null }, []>(
      `SELECT MAX(CAST(SUBSTR(id, 8) AS INTEGER)) as n FROM meme WHERE id LIKE '${prefix}%'`
    )
    .get();
  return `${prefix}${String((row?.n ?? 0) + 1).padStart(4, "0")}`;
}

function formatMemo(m: any): string {
  const badge = m.status === "deprecated" ? " [DEPRECATED]" : "";
  const lines = [
    `[${m.id}]${badge} ${m.category || "general"} | ${m.keywords || ""}`,
    `  "${m.summary}"`,
  ];
  if (m.detail) lines.push(`  ${m.detail}`);
  for (const c of JSON.parse(m.comments || "[]")) {
    lines.push(`  [${c.ts}] ${c.text}`);
  }
  return lines.join("\n");
}

export const meme4cli: Plugin = async (_input) => {
  return {
    tool: {
      meme_write: tool({
        description:
          "Store a piece of knowledge worth keeping across sessions. Use for fixes, decisions, patterns, lessons, insights.",
        args: {
          summary: tool.schema.string().describe("One-line summary"),
          detail: tool.schema.string().optional().describe("Extended details"),
          keywords: tool.schema.string().optional().describe("Comma-separated keywords for search"),
          category: tool.schema.string().optional().describe("Category tag (e.g. fix, decision, pattern, insight)"),
        },
        async execute(args) {
          const id = nextId();
          const t = ts();
          getDb()
            .query(
              `INSERT INTO meme (id, summary, detail, keywords, category, status, created, updated, comments)
               VALUES ($id, $summary, $detail, $keywords, $category, 'active', $ts, $ts, '[]')`
            )
            .run({
              $id: id,
              $summary: args.summary,
              $detail: args.detail ?? null,
              $keywords: args.keywords ?? null,
              $category: args.category ?? null,
              $ts: t,
            });
          return `Stored: ${id}`;
        },
      }),

      meme_read: tool({
        description:
          "Search stored knowledge. Returns matching memos by keyword, category, or free text query.",
        args: {
          query: tool.schema.string().optional().describe("Search text (matches summary, detail, keywords)"),
          category: tool.schema.string().optional().describe("Filter by category"),
          include_deprecated: tool.schema.boolean().optional().describe("Include deprecated memos"),
          limit: tool.schema.number().optional().describe("Max results (default 10)"),
        },
        async execute(args) {
          const conds: string[] = [];
          const params: Record<string, unknown> = {};
          if (!args.include_deprecated) conds.push("status = 'active'");
          if (args.category) {
            conds.push("category = $cat");
            params.$cat = args.category;
          }
          if (args.query) {
            conds.push("(summary LIKE $q OR detail LIKE $q OR keywords LIKE $q)");
            params.$q = `%${args.query}%`;
          }
          const where = conds.length ? `WHERE ${conds.join(" AND ")}` : "";
          const lim = args.limit ?? 10;
          const rows = getDb()
            .query<any, Record<string, unknown>>(
              `SELECT * FROM meme ${where} ORDER BY created DESC LIMIT ${lim}`
            )
            .all(params);
          if (rows.length === 0) return "(no results)";
          return `Found ${rows.length} memo(s):\n\n${rows.map(formatMemo).join("\n\n")}`;
        },
      }),

      meme_deprecate: tool({
        description: "Mark a memo as deprecated. It won't appear in normal search.",
        args: {
          id: tool.schema.string().describe("Memo ID (e.g. 202602.0001)"),
          reason: tool.schema.string().optional().describe("Why it's deprecated"),
        },
        async execute(args) {
          const d = getDb();
          const memo = d.query<any, [string]>(`SELECT * FROM meme WHERE id = ?`).get(args.id);
          if (!memo) return `not found: ${args.id}`;
          if (memo.status === "deprecated") return `already deprecated: ${args.id}`;
          const comments = JSON.parse(memo.comments);
          if (args.reason) comments.push({ text: `deprecated: ${args.reason}`, ts: ts() });
          d.query(`UPDATE meme SET status = 'deprecated', updated = $ts, comments = $c WHERE id = $id`).run({
            $ts: ts(),
            $c: JSON.stringify(comments),
            $id: args.id,
          });
          return `deprecated: ${args.id}`;
        },
      }),

      meme_amend: tool({
        description: "Edit an existing active memo. Only provided fields are updated.",
        args: {
          id: tool.schema.string().describe("Memo ID"),
          summary: tool.schema.string().optional().describe("New summary"),
          detail: tool.schema.string().optional().describe("New detail"),
          keywords: tool.schema.string().optional().describe("New keywords"),
          category: tool.schema.string().optional().describe("New category"),
        },
        async execute(args) {
          const d = getDb();
          const memo = d.query<any, [string]>(`SELECT * FROM meme WHERE id = ?`).get(args.id);
          if (!memo) return `not found: ${args.id}`;
          if (memo.status === "deprecated") return `cannot amend deprecated: ${args.id}`;
          const sets: string[] = ["updated = $ts"];
          const params: Record<string, unknown> = { $id: args.id, $ts: ts() };
          for (const k of ["summary", "detail", "keywords", "category"] as const) {
            if (args[k] !== undefined) {
              sets.push(`${k} = $${k}`);
              params[`$${k}`] = args[k];
            }
          }
          d.query(`UPDATE meme SET ${sets.join(", ")} WHERE id = $id`).run(params);
          return `amended: ${args.id}`;
        },
      }),

      meme_comment: tool({
        description: "Append a comment to an existing memo.",
        args: {
          id: tool.schema.string().describe("Memo ID"),
          text: tool.schema.string().describe("Comment text"),
        },
        async execute(args) {
          const d = getDb();
          const memo = d.query<any, [string]>(`SELECT * FROM meme WHERE id = ?`).get(args.id);
          if (!memo) return `not found: ${args.id}`;
          const comments = JSON.parse(memo.comments);
          comments.push({ text: args.text, ts: ts() });
          d.query(`UPDATE meme SET comments = $c, updated = $ts WHERE id = $id`).run({
            $c: JSON.stringify(comments),
            $ts: ts(),
            $id: args.id,
          });
          return `comment added: ${args.id}`;
        },
      }),
    },
  };
};
