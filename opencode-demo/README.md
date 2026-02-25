# opencode-demo

Demo project for [meme4cli](https://github.com/nullgate/meme4cli) — cross-session memory for AI agents, integrated as an [opencode](https://github.com/anomalyco/opencode) plugin.

> Tested with opencode 1.2.10 + Claude Opus 4.6 only. Other versions/models may work but are untested.

## What is this?

meme4cli gives your AI agent persistent memory across sessions. The agent can store, search, edit, deprecate, and comment on memos — all backed by a local SQLite database.

The plugin exposes 5 tools to the agent:

| Tool | Description |
|------|-------------|
| `meme_write` | Store a memo (summary, detail, keywords, category) |
| `meme_read` | Search memos by keyword, category, or free text |
| `meme_amend` | Edit an existing memo |
| `meme_deprecate` | Mark a memo as deprecated |
| `meme_comment` | Append a comment to a memo |

## Quick Start

```bash
# 1. Clone and enter the demo directory
git clone https://github.com/nullgate/meme4cli.git
cd meme4cli/opencode-demo

# 2. Launch opencode
opencode
```

The plugin loads automatically from `.opencode/plugins/meme4cli.ts`. Data is stored in `.opencode/meme4cli.db`.

## Example Prompts

### Writing memos

```
Remember that our API rate limit is 100 requests per minute.
Store it with category "config" and keywords "api, rate-limit".
```

```
We just decided to use PostgreSQL instead of MySQL for the new service.
Save this decision to your memory.
```

```
Record the following: deploy target is us-east-1, port 8080, health check path /healthz.
Category "infra", keywords "deploy, aws, health".
```

### Searching memos

```
What do you know about our API configuration? Check your memory.
```

```
Search your memory for anything related to deployment.
```

```
Do you have any memos in the "config" category?
```

### Editing memos

```
Update memo 202602.0003 — the rate limit has been raised to 200/min.
```

```
The summary on that last memo is wrong. Amend it to say "PostgreSQL for user service only".
```

### Deprecating memos

```
Deprecate memo 202602.0001, it's no longer relevant.
```

```
Mark all memos about the old MySQL setup as deprecated.
```

### Adding comments

```
Add a comment to memo 202602.0004: "confirmed still valid as of Feb 2026".
```

```
Append a note to the deploy memo — we also need to open port 443.
```

### Testing all tools at once

```
Test all 5 meme4cli tools: create a few memos, search them,
edit one, deprecate one, and add a comment to another.
Then show me the results.
```

### Cross-session recall

In session 1:
```
Remember that the CI pipeline takes ~12 minutes and the main bottleneck
is the integration test suite. Category "ci", keywords "pipeline, slow, tests".
```

In session 2:
```
Why is our CI slow? Check your memory for anything relevant.
```

## How It Works

1. The plugin registers 5 MCP-style tools with opencode
2. When the agent calls a tool, the plugin executes the corresponding SQL against `.opencode/meme4cli.db`
3. Memos are identified by `YYYYMM.NNNN` IDs (auto-incremented per month)
4. Deprecated memos are excluded from search by default (use `include_deprecated` to include them)

## Configuration

| Variable | Description |
|----------|-------------|
| `MEME4CLI_DB` | SQLite file path (default: `.opencode/meme4cli.db`) |

## Compatibility

| Component | Tested Version |
|-----------|---------------|
| opencode  | 1.2.10        |
| Model     | Claude Opus 4.6 |
| Runtime   | Bun (bun:sqlite) |

Other models with tool-use support should work, but prompt behavior may vary.

## License

MIT
