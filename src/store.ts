import type { Backend, Memo } from "./backend/interface.ts";
import { now, formatMemo } from "./util.ts";

export class Store {
  constructor(private backend: Backend) {}

  async init(): Promise<void> {
    await this.backend.init();
  }

  async close(): Promise<void> {
    await this.backend.close();
  }

  async remember(opts: {
    summary: string;
    detail?: string;
    keywords?: string;
    category?: string;
  }): Promise<string> {
    const id = await this.backend.nextId();
    const ts = now();
    const memo: Memo = {
      id,
      summary: opts.summary,
      detail: opts.detail ?? null,
      keywords: opts.keywords ?? null,
      category: opts.category ?? null,
      status: "active",
      created: ts,
      updated: ts,
      comments: "[]",
    };
    await this.backend.insert(memo);
    return id;
  }

  async recall(opts: {
    query?: string;
    category?: string;
    includeDeprecated?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<Memo[]> {
    return this.backend.search(opts);
  }

  async deprecate(id: string, reason?: string): Promise<void> {
    const memo = await this.backend.findById(id);
    if (!memo) throw new Error(`not found: ${id}`);
    if (memo.status === "deprecated") throw new Error(`already deprecated: ${id}`);

    const fields: Partial<Memo> = { status: "deprecated", updated: now() };
    if (reason) {
      const comments = JSON.parse(memo.comments) as { text: string; ts: string }[];
      comments.push({ text: `deprecated: ${reason}`, ts: now() });
      fields.comments = JSON.stringify(comments);
    }
    await this.backend.update(id, fields);
  }

  async amend(
    id: string,
    fields: { summary?: string; detail?: string; keywords?: string; category?: string }
  ): Promise<void> {
    const memo = await this.backend.findById(id);
    if (!memo) throw new Error(`not found: ${id}`);
    if (memo.status === "deprecated") throw new Error(`cannot amend deprecated: ${id}`);

    const update: Partial<Memo> = { updated: now() };
    if (fields.summary !== undefined) update.summary = fields.summary;
    if (fields.detail !== undefined) update.detail = fields.detail;
    if (fields.keywords !== undefined) update.keywords = fields.keywords;
    if (fields.category !== undefined) update.category = fields.category;
    await this.backend.update(id, update);
  }

  async comment(id: string, text: string): Promise<void> {
    const memo = await this.backend.findById(id);
    if (!memo) throw new Error(`not found: ${id}`);

    const comments = JSON.parse(memo.comments) as { text: string; ts: string }[];
    comments.push({ text, ts: now() });
    await this.backend.update(id, { comments: JSON.stringify(comments), updated: now() });
  }

  async get(id: string): Promise<Memo | null> {
    return this.backend.findById(id);
  }
}
