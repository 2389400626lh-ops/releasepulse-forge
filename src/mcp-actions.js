import {
  getFullReleaseReadiness,
  recordEngineeringSignoff,
  postReleaseBriefToJira,
  loadReleaseState,
} from "./jira-service.js";

export async function analyzeReleaseTicketAction(payload) {
  const issueKey = payload?.issueKey;
  if (!issueKey) {
    return { error: "issueKey is required (e.g., PLAT-33512)." };
  }
  return getFullReleaseReadiness(issueKey);
}

export async function recordSignoffAction(payload) {
  const { issueKey, role, decision, note } = payload || {};
  if (!issueKey || !role || !decision) {
    return { error: "issueKey, role, and decision (APPROVED or HOLD) are required." };
  }
  return recordEngineeringSignoff({
    issueKey,
    role,
    decision,
    note: note || "",
    actor: "Rovo / MCP",
  });
}

export async function postReleaseBriefAction(payload) {
  const issueKey = payload?.issueKey;
  if (!issueKey) {
    return { error: "issueKey is required." };
  }
  return postReleaseBriefToJira(issueKey);
}

export async function listReleaseAuditAction(payload) {
  const issueKey = payload?.issueKey;
  if (!issueKey) {
    return { error: "issueKey is required." };
  }
  const state = await loadReleaseState(issueKey);
  return {
    issueKey,
    signoffs: state.signoffs,
    auditCount: state.auditLog.length,
    auditLog: state.auditLog,
  };
}
