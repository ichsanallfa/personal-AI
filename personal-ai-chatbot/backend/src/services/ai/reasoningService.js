export class ReasoningService {
  createProposal(assembledContext, { hypothesis = "", confidence = 0.5, uncertainty = null, evidenceIds = [], missingEvidence = false, suggestedQuestion = null } = {}) {
    if (!assembledContext || typeof assembledContext !== "object") throw new TypeError("assembledContext is required");
    const available = new Set(assembledContext.metadata?.availableEvidenceIds || []);
    const validEvidence = Array.isArray(evidenceIds) ? evidenceIds.filter((id) => available.has(id)) : [];
    const missing = missingEvidence || validEvidence.length === 0;
    return {
      ownerId: assembledContext.metadata.ownerId,
      traceId: assembledContext.metadata.traceId,
      hypothesis: String(hypothesis),
      confidence: Number.isFinite(confidence) ? Math.max(0, Math.min(1, confidence)) : 0,
      uncertainty: uncertainty || { level: missing ? "high" : "low", reason: missing ? "No sufficient active evidence in context" : "Evidence available in assembled context" },
      evidenceIds: validEvidence,
      missingEvidence: missing,
      missingEvidenceNote: missing ? "No sufficient active evidence was supplied." : null,
      suggestedQuestion: missing ? (suggestedQuestion || "Can you clarify what evidence supports this?") : suggestedQuestion,
    };
  }
}

export const reasoningService = new ReasoningService();
