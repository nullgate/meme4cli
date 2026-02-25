export function generateId(): string {
  const now = new Date();
  const yyyy = String(now.getFullYear());
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const seq = String(Math.floor(Math.random() * 9000) + 1000);
  return `${yyyy}${mm}.${seq}`;
}

export function now(): string {
  return new Date().toISOString();
}

export function formatMemo(m: {
  id: string;
  summary: string;
  detail: string | null;
  keywords: string | null;
  category: string | null;
  status: string;
  created: string;
  updated: string;
  comments: string;
}): string {
  const lines: string[] = [];
  const badge = m.status === "deprecated" ? " [DEPRECATED]" : "";
  lines.push(`[${m.id}]${badge} ${m.category || "general"} | ${m.keywords || ""}`);
  lines.push(`  "${m.summary}"`);
  if (m.detail) {
    lines.push(`  ${m.detail}`);
  }
  const comments = JSON.parse(m.comments || "[]") as { text: string; ts: string }[];
  for (const c of comments) {
    lines.push(`  [${c.ts}] ${c.text}`);
  }
  lines.push(`  — created ${m.created.slice(0, 10)}, updated ${m.updated.slice(0, 10)}`);
  return lines.join("\n");
}
