# MySQL Backend

meme4cli theoretically supports MySQL as a storage backend. However, this has not been tested. If you want to try it, ask Opus 4.6 to help you configure and deploy it.

## Environment Variables

| Variable | Description |
|----------|-------------|
| `MEME4CLI_BACKEND` | Set to `mysql` to enable MySQL mode |
| `MEME4CLI_MYSQL_DSN` | MySQL connection string, e.g. `mysql://user:pass@host/db` |

## Notes

- The SQLite backend is the default and the only one that has been tested
- MySQL support exists in the codebase but is untested in production
- Schema migrations are manual — there is no migration tooling
- For setup, configuration, and troubleshooting, prompt your agent:

```
I want to use MySQL as the meme4cli backend.
Help me set up the database, configure the connection, and verify it works.
```

Use at your own risk.
