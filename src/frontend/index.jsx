import React, { useEffect, useState } from "react";
import ForgeReconciler, {
  Box,
  Button,
  ButtonGroup,
  Checkbox,
  Heading,
  Inline,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Text,
  Textfield,
} from "@forge/react";
import { invoke } from "@forge/bridge";

const decisionAppearance = (decision) => {
  if (decision === "GO") return "success";
  if (decision === "CONDITIONAL_GO") return "moved";
  return "removed";
};

const blastAppearance = (blast) => {
  if (blast === "LOW") return "success";
  if (blast === "MEDIUM") return "inprogress";
  if (blast === "HIGH") return "moved";
  return "removed";
};

const App = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await invoke("getReleaseReadiness");
      setData(result);
    } catch (err) {
      setError(err?.message || "Failed to load release readiness analysis.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSignoff = async (role, decision) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await invoke("recordSignoff", { role, decision, note });
      setData(updated);
      setNote("");
      setNotice(`Recorded ${decision} sign-off for ${role} in Forge Storage.`);
    } catch (err) {
      setError(err?.message || "Failed to record sign-off.");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleChecklist = async (itemId, completed) => {
    setBusy(true);
    setError(null);
    try {
      const updated = await invoke("toggleChecklistItem", { itemId, completed });
      setData(updated);
    } catch (err) {
      setError(err?.message || "Failed to update checklist.");
    } finally {
      setBusy(false);
    }
  };

  const handlePostBrief = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await invoke("postReleaseBrief");
      setNotice(
        `Posted ReleasePulse Readiness Brief comment #${res.commentId} (${res.decision}, ${res.readinessScore}/100) to ${res.issueKey}.`
      );
      await loadData();
    } catch (err) {
      setError(err?.message || "Failed to post release readiness comment.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <Box padding="space.200">
        <Inline space="space.100" alignBlock="center">
          <Spinner size="medium" />
          <Text>Analyzing Jira ticket for production release readiness...</Text>
        </Inline>
      </Box>
    );
  }

  if (error && !data) {
    return (
      <SectionMessage appearance="error" title="Analysis failed">
        <Text>{error}</Text>
      </SectionMessage>
    );
  }

  return (
    <Box padding="space.150">
      <Stack space="space.200">
        <Inline spread="space-between" alignBlock="center">
          <Inline space="space.100" alignBlock="center">
            <Heading as="h3">ReleasePulse Readiness Gate</Heading>
            <Lozenge appearance={decisionAppearance(data.decision)} isBold>
              {data.decision}
            </Lozenge>
            <Lozenge appearance={blastAppearance(data.blastRadius)}>
              Blast Radius: {data.blastRadius}
            </Lozenge>
            <Lozenge appearance="inprogress">Score: {data.readinessScore}/100</Lozenge>
            <Lozenge appearance="new">Runs on Atlassian</Lozenge>
          </Inline>
          <Button appearance="subtle" onClick={loadData} isDisabled={busy}>
            Re-scan Ticket
          </Button>
        </Inline>

        {notice && (
          <SectionMessage appearance="confirmation">
            <Text>{notice}</Text>
          </SectionMessage>
        )}

        {error && (
          <SectionMessage appearance="error">
            <Text>{error}</Text>
          </SectionMessage>
        )}

        {data.openBlockersCount > 0 && (
          <SectionMessage appearance="warning" title="Open Blocking Issues Detected">
            <Text>
              Release is blocked by {data.openBlockersCount} unresolved issue(s):{" "}
              {data.openBlockerKeys.join(", ")}.
            </Text>
          </SectionMessage>
        )}

        <Stack space="space.100">
          <Heading as="h4">Detected Deployment Risk Signals</Heading>
          {data.detectedRisks.length === 0 ? (
            <Text>No elevated schema, auth, breaking API, or infra risks detected.</Text>
          ) : (
            <Inline space="space.100" shouldWrap>
              {data.detectedRisks.map((risk) => (
                <Lozenge
                  key={risk.id}
                  appearance={risk.severity === "HIGH" ? "removed" : "moved"}
                >
                  {risk.severity}: {risk.label}
                </Lozenge>
              ))}
            </Inline>
          )}
        </Stack>

        <Stack space="space.100">
          <Heading as="h4">Engineering Evidence Coverage</Heading>
          <Inline space="space.100" shouldWrap>
            {data.evidenceStatus.map((ev) => (
              <Lozenge key={ev.id} appearance={ev.present ? "success" : "removed"}>
                {ev.present ? "PASS" : "MISSING"}: {ev.label}
              </Lozenge>
            ))}
          </Inline>
        </Stack>

        <Stack space="space.100">
          <Heading as="h4">Required Sign-Off Gates (Forge Storage)</Heading>
          <Textfield
            name="signoffNote"
            placeholder="Optional sign-off note (e.g., Staging CI green, rollback verified)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          {data.requiredRoles.map((role) => {
            const rec = data.signoffs?.[role];
            const statusLabel = rec ? rec.decision : "PENDING";
            const statusAppearance =
              statusLabel === "APPROVED"
                ? "success"
                : statusLabel === "HOLD"
                ? "removed"
                : "default";

            return (
              <Inline key={role} spread="space-between" alignBlock="center">
                <Inline space="space.100" alignBlock="center">
                  <Text>
                    {role}
                    {rec?.note ? ` — ${rec.note}` : ""}
                  </Text>
                  <Lozenge appearance={statusAppearance}>{statusLabel}</Lozenge>
                </Inline>
                <ButtonGroup>
                  <Button
                    appearance="primary"
                    onClick={() => handleSignoff(role, "APPROVED")}
                    isDisabled={busy}
                  >
                    Approve
                  </Button>
                  <Button
                    appearance="warning"
                    onClick={() => handleSignoff(role, "HOLD")}
                    isDisabled={busy}
                  >
                    Hold
                  </Button>
                </ButtonGroup>
              </Inline>
            );
          })}
        </Stack>

        <Stack space="space.100">
          <Heading as="h4">Pre-Release Verification Checklist</Heading>
          {data.checklist.map((item) => (
            <Checkbox
              key={item.id}
              label={item.label}
              isChecked={item.completed}
              onChange={(e) => handleToggleChecklist(item.id, e.target.checked)}
              isDisabled={busy}
            />
          ))}
        </Stack>

        <Inline space="space.100">
          <Button appearance="primary" onClick={handlePostBrief} isDisabled={busy}>
            Post Release Readiness Brief to Jira Comments
          </Button>
        </Inline>

        {data.auditLog && data.auditLog.length > 0 && (
          <Stack space="space.050">
            <Heading as="h4">Recent Audit Trail ({data.auditLog.length})</Heading>
            {data.auditLog.slice(0, 5).map((entry, idx) => (
              <Text key={`${entry.timestamp}-${idx}`}>
                [{entry.timestamp.slice(11, 19)} UTC] {entry.type}:{" "}
                {entry.role
                  ? `${entry.role} -> ${entry.decision}${entry.note ? ` (${entry.note})` : ""}`
                  : entry.commentId
                  ? `Posted Jira Comment #${entry.commentId} (${entry.decision})`
                  : `${entry.itemId} -> ${entry.completed ? "checked" : "unchecked"}`}
              </Text>
            ))}
          </Stack>
        )}
      </Stack>
    </Box>
  );
};

ForgeReconciler.render(<App />);
