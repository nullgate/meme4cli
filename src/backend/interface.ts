export interface Memo {
  id: string;
  summary: string;
  detail: string | null;
  keywords: string | null;
  category: string | null;
  status: "active" | "deprecated";
  created: string;
  updated: string;
  comments: string; // JSON array
}

export interface Backend {
  init(): Promise<void>;
  close(): Promise<void>;
  nextId(): Promise<string>;
  insert(memo: Memo): Promise<void>;
  update(id: string, fields: Partial<Memo>): Promise<void>;
  findById(id: string): Promise<Memo | null>;
  search(opts: {
    query?: string;
    category?: string;
    includeDeprecated?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<Memo[]>;
}
