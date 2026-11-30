import test from "node:test";
import assert from "node:assert/strict";
import { ContextAssembler } from "../src/services/ai/contextAssembler.js";
import { ReasoningService } from "../src/services/ai/reasoningService.js";
import { ProposalValidator } from "../src/services/ai/proposalValidator.js";

test("assembles trace metadata and only active, budgeted evidence IDs", () => {
  const assembler = new ContextAssembler({ budget: { memories: 50 } });
  const context = assembler.assemble({ ownerId: "owner-a", message: "why?", systemPrompt: "policy", memories: [{ id: "active-evidence", content: "active" }, { id: "too-large", content: "x".repeat(60) }] });
  assert.ok(context.metadata.traceId);
  assert.equal(context.metadata.ownerId, "owner-a");
  assert.ok(context.metadata.assembledAt);
  assert.deepEqual(context.metadata.availableEvidenceIds, ["active-evidence"]);
});

test("reasoning returns non-mutating missing-evidence proposal and validator assigns authority fields", () => {
  const assembler = new ContextAssembler();
  const context = assembler.assemble({ ownerId: "owner-a", message: "what do I prefer?", systemPrompt: "policy", memories: [] });
  const reasoning = new ReasoningService();
  const validator = new ProposalValidator();
  const candidate = reasoning.createProposal(context, { hypothesis: "Possible preference", evidenceIds: [] });
  assert.equal(candidate.missingEvidence, true);
  assert.ok(candidate.suggestedQuestion);
  assert.deepEqual(candidate.evidenceIds, []);
  const result = validator.validate(candidate, context);
  assert.equal(result.valid, true);
  assert.equal(result.proposal.authoritative, false);
  assert.equal(result.proposal.status, "proposed");
  assert.ok(result.proposal.proposalId);
});

test("validator rejects malformed confidence, foreign evidence and execution fields", () => {
  const context = new ContextAssembler().assemble({ ownerId: "owner-a", message: "x", systemPrompt: "policy", memories: [{ id: "own", content: "fact" }] });
  const reasoning = new ReasoningService();
  const validator = new ProposalValidator();
  const valid = reasoning.createProposal(context, { hypothesis: "fact", evidenceIds: ["own"] });
  assert.equal(validator.validate({ ...valid, confidence: 2 }, context).valid, false);
  assert.equal(validator.validate({ ...valid, evidenceIds: ["foreign"] }, context).valid, false);
  assert.equal(validator.validate({ ...valid, toolCall: { name: "danger" } }, context).valid, false);
  assert.equal(validator.validate({ ...valid, directMutation: true }, context).valid, false);
});

test("uncertainty remains explicit and valid", () => {
  const context = new ContextAssembler().assemble({ ownerId: "owner", message: "ambiguous", systemPrompt: "policy", memories: [{ id: "e1", content: "conflicting fact" }] });
  const reasoning = new ReasoningService();
  const validator = new ProposalValidator();
  const candidate = reasoning.createProposal(context, { hypothesis: "uncertain", confidence: 0.4, uncertainty: { level: "high", reason: "conflicting evidence" }, evidenceIds: ["e1"] });
  assert.equal(validator.validate(candidate, context).valid, true);
});
