# ReleasePulse Readiness Copilot — Atlassian Forge App for Software Teams

> **Ship production releases with zero blind spots — 100% Runs on Atlassian (Forge UI Kit + Forge Storage + Rovo Agent + Atlassian MCP).**  
> Built for **Codegeist 2026** (`Apps for Software Teams`).

## What It Solves

Software teams routinely ship changes while critical release signals—database migrations, OAuth/permission updates, breaking API contracts, missing rollback commands, or open blocking Jira issues—remain buried across ticket descriptions, comments, and subtasks.

**ReleasePulse Readiness Copilot** embeds a deterministic, zero-egress release gate directly inside every Jira issue and Rovo chat:

- **Deterministic Blast-Radius & Readiness Engine**: Scans issue summary, ADF description, labels, comments, subtasks, and blocking issue links across 4 risk dimensions (Database/Schema, Auth/Security, Breaking API, Infra/Config) and 3 evidence gates (Rollback Plan, Test/QA Evidence, Observability).
- **Dynamic Engineering Sign-Off Routing**: Automatically routes required sign-offs (`QA Lead`, `Tech Lead`, `SRE / DevOps`, `Security Engineer`) based on detected risks and persists every `APPROVED` / `HOLD` decision in **Forge Storage (`@forge/kvs`)**.
- **Interactive Pre-Release Checklist & Audit Trail**: Engineers check off release prerequisites directly in the Jira Issue Panel with full timestamped audit logging.
- **One-Click Jira Release Brief**: Publishes a structured Atlassian Document Format (ADF) readiness summary, risk breakdown, and sign-off table straight into Jira comments.
- **Rovo Agent + Atlassian MCP**: Exposes 4 Forge Actions (`analyze-release-ticket`, `record-release-signoff`, `post-release-brief`, `list-release-audit`) to both **Rovo Chat** and **Atlassian MCP** clients (see [`skill.md`](./skill.md)).
- **100% Runs on Atlassian**: Zero external egress, zero third-party API keys, zero data leaving your Atlassian cloud boundary.

## Architecture

- **Forge Modules**: `jira:issuePanel` (UI Kit `@forge/react`), `rovo:agent`, `rovo:mcp`, `action`, `function` (`nodejs24.x` / `arm64`)
- **Permissions**: `read:jira-work`, `write:jira-work`, `storage:app` (no external fetch permissions)
- **Local Verification**: `npm test` (`node --test "tests/*.test.mjs"`)

## Run Unit Tests Locally

```bash
npm test
```

## Deploy to Atlassian Forge

```bash
npm install --no-audit --no-fund --ignore-scripts
forge register
forge deploy -e production
forge install -e production --site <your-site>.atlassian.net --product jira --non-interactive
```

## License

MIT License — see [`LICENSE`](./LICENSE).
