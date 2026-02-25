#!/usr/bin/env bun

import { parseArgs } from "util";
import { SqliteBackend } from "./backend/sqlite.ts";
import { MysqlBackend } from "./backend/mysql.ts";
import type { Backend } from "./backend/interface.ts";
import { Store } from "./store.ts";
import { formatMemo } from "./util.ts";

function getBackend(): Backend {
  const backendType = process.env.MEME4CLI_BACKEND ?? "sqlite";
  if (backendType === "mysql") {
    const dsn = process.env.MEME4CLI_MYSQL_DSN;
    if (!dsn) {
      console.error("MEME4CLI_MYSQL_DSN is required for mysql backend");
      process.exit(1);
    }
    return new MysqlBackend(dsn);
  }
  const path = process.env.MEME4CLI_DB ?? "meme4cli.db";
  return new SqliteBackend(path);
}

function usage(): never {
  console.log(`meme4cli — cross-session memory for AI agents

Commands:
  remember  --summary "..." [--detail "..."] [--keywords "..."] [--category "..."]
  recall    [query] [--category "..."] [--limit N] [--include-deprecated]
  deprecate <id> [--reason "..."]
  amend     <id> [--summary "..."] [--detail "..."] [--keywords "..."] [--category "..."]
  comment   <id> --text "..."
  get       <id>

Environment:
  MEME4CLI_BACKEND    sqlite (default) | mysql
  MEME4CLI_DB         SQLite file path (default: meme4cli.db)
  MEME4CLI_MYSQL_DSN  MySQL connection string (mysql://user:pass@host/db)`);
  process.exit(0);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args[0] === "--help" || args[0] === "-h") usage();

  const command = args[0];
  const rest = args.slice(1);

  const backend = getBackend();
  const store = new Store(backend);
  await store.init();

  try {
    switch (command) {
      case "remember": {
        const { values } = parseArgs({
          args: rest,
          options: {
            summary: { type: "string", short: "s" },
            detail: { type: "string", short: "d" },
            keywords: { type: "string", short: "k" },
            category: { type: "string", short: "c" },
          },
          strict: true,
        });
        if (!values.summary) {
          console.error("--summary is required");
          process.exit(1);
        }
        const id = await store.remember({
          summary: values.summary,
          detail: values.detail,
          keywords: values.keywords,
          category: values.category,
        });
        console.log(id);
        break;
      }

      case "recall": {
        const { values, positionals } = parseArgs({
          args: rest,
          options: {
            category: { type: "string", short: "c" },
            limit: { type: "string", short: "l" },
            "include-deprecated": { type: "boolean" },
          },
          allowPositionals: true,
          strict: true,
        });
        const results = await store.recall({
          query: positionals.join(" ") || undefined,
          category: values.category,
          includeDeprecated: values["include-deprecated"],
          limit: values.limit ? parseInt(values.limit) : undefined,
        });
        if (results.length === 0) {
          console.log("(no results)");
        } else {
          console.log(`Found ${results.length} memo(s):\n`);
          for (const m of results) {
            console.log(formatMemo(m));
            console.log();
          }
        }
        break;
      }

      case "deprecate": {
        const { values, positionals } = parseArgs({
          args: rest,
          options: { reason: { type: "string", short: "r" } },
          allowPositionals: true,
          strict: true,
        });
        const id = positionals[0];
        if (!id) {
          console.error("usage: meme4cli deprecate <id> [--reason '...']");
          process.exit(1);
        }
        await store.deprecate(id, values.reason);
        console.log(`deprecated: ${id}`);
        break;
      }

      case "amend": {
        const { values, positionals } = parseArgs({
          args: rest,
          options: {
            summary: { type: "string", short: "s" },
            detail: { type: "string", short: "d" },
            keywords: { type: "string", short: "k" },
            category: { type: "string", short: "c" },
          },
          allowPositionals: true,
          strict: true,
        });
        const id = positionals[0];
        if (!id) {
          console.error("usage: meme4cli amend <id> [--summary '...'] [--detail '...'] ...");
          process.exit(1);
        }
        await store.amend(id, {
          summary: values.summary,
          detail: values.detail,
          keywords: values.keywords,
          category: values.category,
        });
        console.log(`amended: ${id}`);
        break;
      }

      case "comment": {
        const { values, positionals } = parseArgs({
          args: rest,
          options: { text: { type: "string", short: "t" } },
          allowPositionals: true,
          strict: true,
        });
        const id = positionals[0];
        if (!id || !values.text) {
          console.error("usage: meme4cli comment <id> --text '...'");
          process.exit(1);
        }
        await store.comment(id, values.text);
        console.log(`comment added: ${id}`);
        break;
      }

      case "get": {
        const id = rest[0];
        if (!id) {
          console.error("usage: meme4cli get <id>");
          process.exit(1);
        }
        const memo = await store.get(id);
        if (!memo) {
          console.error(`not found: ${id}`);
          process.exit(1);
        }
        console.log(formatMemo(memo));
        break;
      }

      default:
        console.error(`unknown command: ${command}`);
        usage();
    }
  } finally {
    await store.close();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
