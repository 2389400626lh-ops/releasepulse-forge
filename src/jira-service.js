import api, { route } from "@forge/api";
import { kvs } from "@forge/kvs";
import { analyzeReleaseTicket, buildReleaseBriefAdf } from "./release-engine.js";

const stateKey = (issueKey) => `releasepulse:v1:${issueKey}`;

export async function fetchJiraIssue(issueKey) {
  const response = await api
    .asApp()
    .requestJira(
      route`/rest/api/3/issue/${issueKey}?fields=summary,description,priority,status,labels,issuetype,subtasks,issuelinks,comment`,
      { headers: { Accept: "application/json" } }
    );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Jira API error (${response.status}): ${body.slice(0, 200)}`);
  }
  return response.json();
}

export async function loadReleaseState(issueKey) {
  const saved = await kvs.get(stateKey(issueKey));
  if (saved && typeof saved === "object") {
    return {
      signoffs: saved.signoffs || {},
      checkedItems: saved.checkedItems || {},
      auditLog: Array.isArray(saved.auditLog) ? saved.auditLog : [],
    };
  }
  return { signoffs: {}, checkedItems: {}, auditLog: [] };
}

export async function saveReleaseState(issueKey, state) {
  await kvs.set(stateKey(issueKey), state);
  return state;
}

export async function getFullReleaseReadiness(issueKey) {
  const [issue, savedState] = await Promise.all([
    fetchJiraIssue(issueKey),
    loadReleaseState(issueKey),
  ]);
  const analysis = analyzeReleaseTicket(issue, savedState);
  return {
    ...analysis,
    auditLog: savedState.auditLog,
  };
}

export async function recordEngineeringSignoff({ issueKey, role, decision, note = "", actor = "Jira User" }) {
  const normalizedDecision = String(decision || "").toUpperCase();
  if (!["APPROVED", "HOLD"].includes(normalizedDecision)) {
    throw new Error("Decision must be APPROVED or HOLD.");
  }

  const state = await loadReleaseState(issueKey);
  const timestamp = new Date().toISOString();
  state.signoffs[role] = {
    role,
    decision: normalizedDecision,
    note: String(note || "").trim(),
    actor,
    timestamp,
  };
  state.auditLog.unshift({
    type: "SIGN_OFF",
    role,
    decision: normalizedDecision,
    note: String(note || "").trim(),
    actor,
    timestamp,
  });
  state.auditLog = state.auditLog.slice(0, 25);
  await saveReleaseState(issueKey, state);

  return getFullReleaseReadiness(issueKey);
}

export async function toggleChecklistItemState({ issueKey, itemId, completed, actor = "Jira User" }) {
  const state = await loadReleaseState(issueKey);
  state.checkedItems[itemId] = Boolean(completed);
  state.auditLog.unshift({
    type: "CHECKLIST",
    itemId,
    completed: Boolean(completed),
    actor,
    timestamp: new Date().toISOString(),
  });
  state.auditLog = state.auditLog.slice(0, 25);
  await saveReleaseState(issueKey, state);

  return getFullReleaseReadiness(issueKey);
}

export async function postReleaseBriefToJira(issueKey) {
  const analysis = await getFullReleaseReadiness(issueKey);
  const adfBody = buildReleaseBriefAdf(analysis);

  const response = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ body: adfBody }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Failed to post Jira comment (${response.status}): ${body.slice(0, 200)}`);
  }

  const created = await response.json();
  const state = await loadReleaseState(issueKey);
  state.auditLog.unshift({
    type: "COMMENT_POSTED",
    commentId: created.id,
    decision: analysis.decision,
    readinessScore: analysis.readinessScore,
    timestamp: new Date().toISOString(),
  });
  state.auditLog = state.auditLog.slice(0, 25);
  await saveReleaseState(issueKey, state);

  return {
    commentId: created.id,
    issueKey,
    decision: analysis.decision,
    readinessScore: analysis.readinessScore,
    auditLog: state.auditLog,
  };
}
