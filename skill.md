---
name: releasepulse-readiness-copilot
description: Evaluate Jira software tickets for production release readiness, blast radius, rollback coverage, and multi-role engineering sign-offs (QA Lead, Tech Lead, SRE / DevOps, Security Engineer) 100% natively on Atlassian Forge.
---

# ReleasePulse Readiness Copilot (`rovo:mcp` + `rovo:agent`)

## Tools Exposed via Atlassian Forge MCP (`releasepulse-mcp-server`)

1. **`analyze-release-ticket`** (`GET`)
   - **Input**: `{ "issueKey": "PLAT-33512" }`
   - **Output**: Deterministic `readinessScore` (0–100), `blastRadius` (`LOW` | `MEDIUM` | `HIGH` | `CRITICAL`), `decision` (`GO` | `CONDITIONAL_GO` | `HOLD`), detected deployment risk signals (Database Migration, Auth/Security, Breaking API, Infra/Config), engineering evidence coverage (Rollback Plan, Test/QA, Observability), open blockers/subtasks, and required sign-off roles.

2. **`record-release-signoff`** (`CREATE`)
   - **Input**: `{ "issueKey": "PLAT-33512", "role": "SRE / DevOps", "decision": "APPROVED", "note": "DB snapshot & rollback verified" }`
   - **Output**: Updated readiness evaluation persisted in Forge Storage (`@forge/kvs`).

3. **`post-release-brief`** (`CREATE`)
   - **Input**: `{ "issueKey": "PLAT-33512" }`
   - **Output**: Posts a structured Atlassian Document Format (ADF) Release Readiness Brief comment onto the Jira issue and logs the comment ID in the audit trail.

4. **`list-release-audit`** (`GET`)
   - **Input**: `{ "issueKey": "PLAT-33512" }`
   - **Output**: Chronological Forge Storage sign-off and release gate audit history.
