import Resolver from "@forge/resolver";
import {
  getFullReleaseReadiness,
  recordEngineeringSignoff,
  toggleChecklistItemState,
  postReleaseBriefToJira,
} from "./jira-service.js";

const resolver = new Resolver();

resolver.define("getReleaseReadiness", async ({ context }) => {
  const issueKey = context?.extension?.issue?.key;
  if (!issueKey) {
    throw new Error("Missing Jira issue key in Forge context.");
  }
  return getFullReleaseReadiness(issueKey);
});

resolver.define("recordSignoff", async ({ payload, context }) => {
  const issueKey = context?.extension?.issue?.key;
  if (!issueKey) {
    throw new Error("Missing Jira issue key in Forge context.");
  }
  const actor = context?.accountId ? `Atlassian:${context.accountId.slice(-6)}` : "Jira Engineer";
  return recordEngineeringSignoff({
    issueKey,
    role: payload.role,
    decision: payload.decision,
    note: payload.note || "",
    actor,
  });
});

resolver.define("toggleChecklistItem", async ({ payload, context }) => {
  const issueKey = context?.extension?.issue?.key;
  if (!issueKey) {
    throw new Error("Missing Jira issue key in Forge context.");
  }
  const actor = context?.accountId ? `Atlassian:${context.accountId.slice(-6)}` : "Jira Engineer";
  return toggleChecklistItemState({
    issueKey,
    itemId: payload.itemId,
    completed: payload.completed,
    actor,
  });
});

resolver.define("postReleaseBrief", async ({ context }) => {
  const issueKey = context?.extension?.issue?.key;
  if (!issueKey) {
    throw new Error("Missing Jira issue key in Forge context.");
  }
  return postReleaseBriefToJira(issueKey);
});

export const handler = resolver.getDefinitions();
