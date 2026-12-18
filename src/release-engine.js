// Deterministic Release Readiness & Blast-Radius Engine for Software Teams.
// Runs 100% inside Atlassian Forge with zero external egress.

export const SIGN_OFF_ROLES = [
  "QA Lead",
  "Tech Lead",
  "SRE / DevOps",
  "Security Engineer",
];

const RISK_DIMENSIONS = [
  {
    id: "db_migration",
    label: "Database & Schema Migration",
    severity: "HIGH",
    penalty: 18,
    requiredRole: "SRE / DevOps",
    keywords: [
      /\bmigration\b/i,
      /\balter\s+table\b/i,
      /\bdrop\s+(column|table|index)\b/i,
      /\bschema\s+(change|update|migration)\b/i,
      /\bbackfill\b/i,
      /\bflyway\b/i,
      /\bprisma\s+migrate\b/i,
      /\bddl\b/i,
      /\bpostgres|mysql|dynamodb\b/i,
    ],
    checkItem: {
      id: "chk-db-backup",
      label: "Verify zero-downtime migration script & pre-deploy DB snapshot",
    },
  },
  {
    id: "auth_security",
    label: "Auth, Permissions & Security",
    severity: "HIGH",
    penalty: 16,
    requiredRole: "Security Engineer",
    keywords: [
      /\boauth\b/i,
      /\bjwt\b/i,
      /\brbac\b/i,
      /\bpermission(s)?\b/i,
      /\bauth(entication|orization)?\b/i,
      /\bsecret(s)?\b/i,
      /\bencrypt(ion)?\b/i,
      /\bcve-\d+/i,
      /\bcsrf|xss|cors\b/i,
      /\btoken\s+(rotation|refresh|expiry)\b/i,
    ],
    checkItem: {
      id: "chk-sec-review",
      label: "Confirm least-privilege scopes, secret hygiene & security review",
    },
  },
  {
    id: "breaking_api",
    label: "Breaking API & Contract Changes",
    severity: "HIGH",
    penalty: 15,
    requiredRole: "Tech Lead",
    keywords: [
      /\bbreaking\s+(change|api|contract)\b/i,
      /\bdeprecat(e|ed|ion)\b/i,
      /\bwebhook\s+(payload|schema|v\d)\b/i,
      /\bgraphql\s+schema\b/i,
      /\bapi\s+v[2-9]\b/i,
      /\bcontract\s+change\b/i,
      /\bbackward(s)?\s+incompatib/i,
      /\bpublic\s+endpoint\b/i,
    ],
    checkItem: {
      id: "chk-api-compat",
      label: "Validate consumer contract compatibility & API versioning notes",
    },
  },
  {
    id: "infra_config",
    label: "Infrastructure, Rollout & Config",
    severity: "MEDIUM",
    penalty: 10,
    requiredRole: "SRE / DevOps",
    keywords: [
      /\bterraform\b/i,
      /\bkubernetes|k8s|helm\b/i,
      /\bdocker(file)?\b/i,
      /\benv\s+var(s)?\b/i,
      /\bcanary\b/i,
      /\bfeature\s+flag\b/i,
      /\brate\s+limit\b/i,
      /\bredis|kafka|sqs\b/i,
      /\bcdn|dns|ingress\b/i,
    ],
    checkItem: {
      id: "chk-infra-config",
      label: "Confirm production env vars, feature-flag defaults & canary thresholds",
    },
  },
];

const EVIDENCE_CHECKS = [
  {
    id: "rollback_plan",
    label: "Rollback & Recovery Plan",
    missingPenalty: 20,
    patterns: [
      /\brollback\b/i,
      /\brevert\b/i,
      /\bkill\s*switch\b/i,
      /\bfallback\b/i,
      /\bfeature\s+flag\s+(off|disable|toggle)\b/i,
      /\bsnapshot\s+restore\b/i,
    ],
    checkItem: {
      id: "chk-rollback",
      label: "Document tested rollback command or feature-flag kill switch",
    },
  },
  {
    id: "test_verification",
    label: "Automated Test & QA Evidence",
    missingPenalty: 15,
    patterns: [
      /\bunit\s+test(s)?\b/i,
      /\bintegration\s+test(s)?\b/i,
      /\be2e\b/i,
      /\bstaging\s+(verified|tested|passed)\b/i,
      /\bload\s+test\b/i,
      /\bregression\b/i,
      /\bqa\s+(passed|verified|sign-?off)\b/i,
      /\bci\s+(green|passed)\b/i,
    ],
    checkItem: {
      id: "chk-qa-verify",
      label: "Attach passing CI/unit/staging verification evidence",
    },
  },
  {
    id: "observability",
    label: "Observability & Alerting",
    missingPenalty: 10,
    patterns: [
      /\bdashboard\b/i,
      /\balert(s|ing)?\b/i,
      /\bmetric(s)?\b/i,
      /\bdatadog|prometheus|grafana|sentry|cloudwatch|new\s+relic\b/i,
      /\bslo|sla\b/i,
      /\blogging|telemetry|trace\b/i,
    ],
    checkItem: {
      id: "chk-observability",
      label: "Confirm error-rate dashboard & on-call alert thresholds",
    },
  },
];

/**
 * Extracts plain text recursively from Atlassian Document Format (ADF) or raw strings.
 */
export function extractTextFromAdf(node) {
  if (!node) return "";
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(extractTextFromAdf).filter(Boolean).join(" ");
  const parts = [];
  if (typeof node.text === "string") parts.push(node.text);
  if (Array.isArray(node.content)) {
    parts.push(node.content.map(extractTextFromAdf).filter(Boolean).join(" "));
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

/**
 * Normalizes a Jira issue payload into a flat corpus and structured metadata.
 */
export function buildIssueCorpus(issue) {
  const fields = issue?.fields || {};
  const summary = fields.summary || "";
  const descriptionText = extractTextFromAdf(fields.description);
  const labels = Array.isArray(fields.labels) ? fields.labels : [];
  const priority = fields.priority?.name || "Medium";
  const status = fields.status?.name || "In Progress";
  const issueType = fields.issuetype?.name || "Task";

  const comments = Array.isArray(fields.comment?.comments)
    ? fields.comment.comments.map((c) => extractTextFromAdf(c.body)).filter(Boolean)
    : [];

  const subtasks = Array.isArray(fields.subtasks) ? fields.subtasks : [];
  const openSubtasks = subtasks.filter((st) => {
    const cat = st?.fields?.status?.statusCategory?.key;
    const name = (st?.fields?.status?.name || "").toLowerCase();
    return cat !== "done" && name !== "done" && name !== "closed";
  });

  const issueLinks = Array.isArray(fields.issuelinks) ? fields.issuelinks : [];
  const openBlockers = issueLinks.filter((link) => {
    const inward = (link?.type?.inward || "").toLowerCase();
    const blocker = link?.inwardIssue;
    if (!blocker || !inward.includes("block")) return false;
    const cat = blocker?.fields?.status?.statusCategory?.key;
    const name = (blocker?.fields?.status?.name || "").toLowerCase();
    return cat !== "done" && name !== "done" && name !== "closed";
  });

  const combinedText = [
    summary,
    descriptionText,
    labels.join(" "),
    comments.join(" "),
  ]
    .filter(Boolean)
    .join("\n");

  return {
    issueKey: issue?.key || "UNKNOWN",
    summary,
    descriptionText,
    labels,
    priority,
    status,
    issueType,
    openSubtasksCount: openSubtasks.length,
    totalSubtasksCount: subtasks.length,
    openBlockersCount: openBlockers.length,
    openBlockerKeys: openBlockers.map((b) => b.inwardIssue?.key).filter(Boolean),
    combinedText,
  };
}

/**
 * Evaluates software release readiness from a Jira issue and existing Forge Storage state.
 */
export function analyzeReleaseTicket(issue, savedState = {}) {
  const corpus = buildIssueCorpus(issue);
  const signoffs = savedState?.signoffs || {};
  const checkedItems = savedState?.checkedItems || {};

  let score = 100;
  const detectedRisks = [];
  const requiredRolesSet = new Set(["QA Lead"]);
  const checklist = [];

  for (const dim of RISK_DIMENSIONS) {
    const matched = dim.keywords.some((re) => re.test(corpus.combinedText));
    if (matched) {
      score -= dim.penalty;
      detectedRisks.push({
        id: dim.id,
        label: dim.label,
        severity: dim.severity,
        requiredRole: dim.requiredRole,
      });
      requiredRolesSet.add(dim.requiredRole);
      checklist.push({
        ...dim.checkItem,
        completed: Boolean(checkedItems[dim.checkItem.id]),
      });
    }
  }

  const evidenceStatus = [];
  const missingEvidence = [];
  for (const ev of EVIDENCE_CHECKS) {
    const present = ev.patterns.some((re) => re.test(corpus.combinedText));
    evidenceStatus.push({ id: ev.id, label: ev.label, present });
    if (!present) {
      score -= ev.missingPenalty;
      missingEvidence.push(ev.label);
    }
    checklist.push({
      ...ev.checkItem,
      completed: present || Boolean(checkedItems[ev.checkItem.id]),
    });
  }

  // Priority & dependency penalties
  if (/^(highest|critical|blocker)$/i.test(corpus.priority)) {
    requiredRolesSet.add("Tech Lead");
    score -= 5;
  }
  if (corpus.openBlockersCount > 0) {
    score -= Math.min(25, corpus.openBlockersCount * 15);
  }
  if (corpus.openSubtasksCount > 0) {
    score -= Math.min(15, corpus.openSubtasksCount * 5);
  }

  // Credit for completed human sign-offs (up to +15 recovery when risks are mitigated)
  const requiredRoles = Array.from(requiredRolesSet);
  const approvedRoles = requiredRoles.filter(
    (role) => signoffs[role]?.decision === "APPROVED"
  );
  const holdRoles = requiredRoles.filter(
    (role) => signoffs[role]?.decision === "HOLD"
  );
  const pendingRoles = requiredRoles.filter(
    (role) => !signoffs[role] || !["APPROVED", "HOLD"].includes(signoffs[role].decision)
  );

  if (requiredRoles.length > 0 && approvedRoles.length > 0) {
    score += Math.round((approvedRoles.length / requiredRoles.length) * 12);
  }

  const readinessScore = Math.max(0, Math.min(100, score));

  // Blast radius classification
  const highRiskCount = detectedRisks.filter((r) => r.severity === "HIGH").length;
  let blastRadius = "LOW";
  if (highRiskCount >= 2 || corpus.openBlockersCount > 0) {
    blastRadius = "CRITICAL";
  } else if (highRiskCount === 1) {
    blastRadius = "HIGH";
  } else if (detectedRisks.length > 0) {
    blastRadius = "MEDIUM";
  }

  // Final release gate decision
  let decision = "GO";
  if (holdRoles.length > 0 || corpus.openBlockersCount > 0 || readinessScore < 55) {
    decision = "HOLD";
  } else if (pendingRoles.length > 0 || missingEvidence.length > 0 || readinessScore < 80) {
    decision = "CONDITIONAL_GO";
  }

  return {
    issueKey: corpus.issueKey,
    summary: corpus.summary,
    priority: corpus.priority,
    status: corpus.status,
    readinessScore,
    blastRadius,
    decision,
    detectedRisks,
    evidenceStatus,
    missingEvidence,
    openBlockersCount: corpus.openBlockersCount,
    openBlockerKeys: corpus.openBlockerKeys,
    openSubtasksCount: corpus.openSubtasksCount,
    requiredRoles,
    approvedRoles,
    holdRoles,
    pendingRoles,
    signoffs,
    checklist,
    runsOnAtlassian: true,
  };
}

/**
 * Builds an Atlassian Document Format (ADF) comment for Jira.
 */
export function buildReleaseBriefAdf(analysis) {
  const riskLines =
    analysis.detectedRisks.length > 0
      ? analysis.detectedRisks.map((r) => `[${r.severity}] ${r.label} (Owner: ${r.requiredRole})`)
      : ["No elevated deployment risk signals detected."];

  const signoffLines = analysis.requiredRoles.map((role) => {
    const rec = analysis.signoffs?.[role];
    if (!rec) return `${role}: PENDING`;
    return `${role}: ${rec.decision}${rec.note ? ` — ${rec.note}` : ""}`;
  });

  const checklistLines = analysis.checklist.map(
    (item) => `${item.completed ? "[x]" : "[ ]"} ${item.label}`
  );

  const makeParagraph = (text) => ({
    type: "paragraph",
    content: [{ type: "text", text }],
  });

  const makeBulletList = (items) => ({
    type: "bulletList",
    content: items.map((text) => ({
      type: "listItem",
      content: [makeParagraph(text)],
    })),
  });

  return {
    type: "doc",
    version: 1,
    content: [
      {
        type: "heading",
        attrs: { level: 3 },
        content: [
          {
            type: "text",
            text: `ReleasePulse Readiness Brief — ${analysis.issueKey} (${analysis.decision})`,
          },
        ],
      },
      makeParagraph(
        `Readiness Score: ${analysis.readinessScore}/100 | Blast Radius: ${analysis.blastRadius} | Open Blockers: ${analysis.openBlockersCount} | Open Subtasks: ${analysis.openSubtasksCount}`
      ),
      {
        type: "heading",
        attrs: { level: 4 },
        content: [{ type: "text", text: "Detected Risk Signals" }],
      },
      makeBulletList(riskLines),
      {
        type: "heading",
        attrs: { level: 4 },
        content: [{ type: "text", text: "Engineering Sign-Off Gates" }],
      },
      makeBulletList(signoffLines),
      {
        type: "heading",
        attrs: { level: 4 },
        content: [{ type: "text", text: "Pre-Release Checklist" }],
      },
      makeBulletList(checklistLines),
      makeParagraph("Generated 100% natively on Atlassian Forge (zero external egress)."),
    ],
  };
}
