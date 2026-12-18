import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeReleaseTicket,
  buildReleaseBriefAdf,
  extractTextFromAdf,
} from "../src/release-engine.js";

test("high-risk schema + auth release without rollback plan triggers HOLD and routes SRE + Security + QA", () => {
  const issue = {
    key: "PLAT-901",
    fields: {
      summary: "Migrate user_sessions table and rotate OAuth JWT signing keys",
      description: {
        type: "doc",
        version: 1,
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Run ALTER TABLE migration on Postgres and update OAuth token expiry.",
              },
            ],
          },
        ],
      },
      priority: { name: "High" },
      status: { name: "In Review" },
      labels: ["backend", "release"],
      subtasks: [],
      issuelinks: [],
      comment: { comments: [] },
    },
  };

  const result = analyzeReleaseTicket(issue, {});
  assert.equal(result.blastRadius, "CRITICAL");
  assert.equal(result.decision, "HOLD");
  assert.ok(result.readinessScore < 55);
  assert.ok(result.requiredRoles.includes("QA Lead"));
  assert.ok(result.requiredRoles.includes("SRE / DevOps"));
  assert.ok(result.requiredRoles.includes("Security Engineer"));
  assert.ok(result.missingEvidence.includes("Rollback & Recovery Plan"));
});

test("well-documented low-risk release with rollback, tests, observability and QA sign-off reaches GO", () => {
  const issue = {
    key: "PLAT-902",
    fields: {
      summary: "Add CSV export button to sprint velocity widget",
      description:
        "Unit tests and staging verified. Datadog dashboard metrics enabled. Rollback via git revert.",
      priority: { name: "Medium" },
      status: { name: "Ready for Release" },
      labels: ["frontend"],
      subtasks: [],
      issuelinks: [],
      comment: { comments: [] },
    },
  };

  const result = analyzeReleaseTicket(issue, {
    signoffs: {
      "QA Lead": { decision: "APPROVED", note: "Staging regression green" },
    },
  });

  assert.equal(result.blastRadius, "LOW");
  assert.equal(result.decision, "GO");
  assert.ok(result.readinessScore >= 90);
  assert.deepEqual(result.pendingRoles, []);
});

test("explicit HOLD sign-off or open blocker forces HOLD decision even on high score", () => {
  const issue = {
    key: "PLAT-903",
    fields: {
      summary: "Update button padding",
      description: "Unit tests green, rollback via git revert, Sentry alerting active.",
      priority: { name: "Low" },
      status: { name: "In Progress" },
      labels: [],
      subtasks: [],
      issuelinks: [
        {
          type: { inward: "is blocked by" },
          inwardIssue: {
            key: "PLAT-880",
            fields: { status: { name: "In Progress", statusCategory: { key: "indeterminate" } } },
          },
        },
      ],
      comment: { comments: [] },
    },
  };

  const result = analyzeReleaseTicket(issue, {
    signoffs: { "QA Lead": { decision: "APPROVED", note: "UI looks good" } },
  });
  assert.equal(result.openBlockersCount, 1);
  assert.equal(result.decision, "HOLD");

  const adf = buildReleaseBriefAdf(result);
  assert.equal(adf.type, "doc");
  assert.match(extractTextFromAdf(adf), /PLAT-903 \(HOLD\)/);
});
