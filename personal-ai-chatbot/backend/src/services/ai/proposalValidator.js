import { randomUUID } from "crypto";

const FORBIDDEN_KEYS = new Set(["executeAction", "toolCall", "directMutation", "writeDocument", "save", "db", "database"]);

function findForbidden(value, path = "proposal") {
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, child]) => FORBIDDEN_KEYS.has(key) ? [`${path}.${key} is forbidden`] : findForbidden(child, `${path}.${key}`));
}

export class ProposalValidator {
  validate(candidate, assembledContext) {
    const errors = [];
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return { valid: false, proposal: null, errors: ["proposal must be an object"] };
    errors.push(...findForbidden(candidate));
    const ownerId = assembledContext?.metadata?.ownerId;
    const traceId = assembledContext?.metadata?.traceId;
    if (!ownerId || candidate.ownerId !== ownerId) errors.push("ownerId does not match context");
    if (!traceId || candidate.traceId !== traceId) errors.push("traceId does not match context");
    if (typeof candidate.hypothesis !== "string" || !candidate.hypothesis.trim()) errors.push("hypothesis must be non-empty");
    if (!Number.isFinite(candidate.confidence) || candidate.confidence < 0 || candidate.confidence > 1) errors.push("confidence must be between 0 and 1");
    if (!candidate.uncertainty || typeof candidate.uncertainty !== "object" || typeof candidate.uncertainty.level !== "string" || typeof candidate.uncertainty.reason !== "string") errors.push("uncertainty must include level and reason");
    if (!Array.isArray(candidate.evidenceIds)) errors.push("evidenceIds must be an array");
    else {
      const available = new Set(assembledContext?.metadata?.availableEvidenceIds || []);
      for (const id of candidate.evidenceIds) if (!available.has(id)) errors.push(`evidenceId is not available: ${id}`);
    }
    if (typeof candidate.missingEvidence !== "boolean") errors.push("missingEvidence must be boolean");
    if (candidate.missingEvidence && (!candidate.suggestedQuestion || typeof candidate.suggestedQuestion !== "string")) errors.push("suggestedQuestion required when evidence is missing");
    if (errors.length) return { valid: false, proposal: null, errors };
    return { valid: true, proposal: { ...candidate, proposalId: randomUUID(), authoritative: false, status: "proposed" }, errors: [] };
  }
}

export const proposalValidator = new ProposalValidator();
