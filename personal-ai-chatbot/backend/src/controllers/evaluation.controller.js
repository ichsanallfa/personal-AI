import { evaluationService } from "../services/evaluation/evaluationService.js";
import { reflectionManager } from "../services/evaluation/reflectionManager.js";
import { selfImprovementManager } from "../services/evaluation/selfImprovementManager.js";
import { NotFoundError } from "../utils/appError.js";

export const listTraces = async (req, res, next) => {
  try {
    const operationType = req.query?.operationType || null;
    const traces = evaluationService.listTraces(req.user.userId, { operationType });
    res.json({ success: true, data: traces });
  } catch (error) {
    next(error);
  }
};

export const getTrace = async (req, res, next) => {
  try {
    const trace = evaluationService.getTrace(req.params.traceId, req.user.userId);
    if (!trace) throw new NotFoundError(`Trace [${req.params.traceId}] not found`);
    res.json({ success: true, data: trace });
  } catch (error) {
    next(error);
  }
};

export const listReflections = async (req, res, next) => {
  try {
    const reflections = reflectionManager.listReflections(req.user.userId);
    res.json({ success: true, data: reflections });
  } catch (error) {
    next(error);
  }
};

export const createReflection = async (req, res, next) => {
  try {
    const {
      traceId,
      decisionId = null,
      outcomeId = null,
      evidenceIds = [],
      findingSummary,
      consistencyStatus = null,
      isSelfThemedChat = false,
    } = req.body || {};
    const reflection = reflectionManager.createReflection({
      ownerId: req.user.userId,
      traceId,
      decisionId,
      outcomeId,
      evidenceIds,
      findingSummary,
      consistencyStatus,
      isSelfThemedChat,
    });
    res.status(201).json({ success: true, data: reflection });
  } catch (error) {
    next(error);
  }
};

export const listProposals = async (req, res, next) => {
  try {
    const status = req.query?.status || null;
    const proposals = selfImprovementManager.listProposals(req.user.userId, { status });
    res.json({ success: true, data: proposals });
  } catch (error) {
    next(error);
  }
};

export const getProposal = async (req, res, next) => {
  try {
    const proposal = selfImprovementManager.getProposal(req.params.proposalId, req.user.userId);
    if (!proposal) throw new NotFoundError(`Proposal [${req.params.proposalId}] not found`);
    res.json({ success: true, data: proposal });
  } catch (error) {
    next(error);
  }
};

export const createProposal = async (req, res, next) => {
  try {
    const { reflectionId, targetScope, proposedParams } = req.body || {};
    const proposal = selfImprovementManager.createProposal({
      ownerId: req.user.userId,
      reflectionId,
      targetScope,
      proposedParams,
    });
    res.status(201).json({ success: true, data: proposal });
  } catch (error) {
    next(error);
  }
};

export const evaluateProposalSandbox = async (req, res, next) => {
  try {
    const { benchmarkCases = null, llmSelfEval = null } = req.body || {};
    const result = selfImprovementManager.evaluateInSandbox({
      proposalId: req.params.proposalId,
      ownerId: req.user.userId,
      benchmarkCases,
      llmSelfEval,
    });
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const requestProposalApproval = async (req, res, next) => {
  try {
    const result = selfImprovementManager.requestApproval({
      proposalId: req.params.proposalId,
      ownerId: req.user.userId,
      actorRole: req.user.role,
    });
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const approveProposal = async (req, res, next) => {
  try {
    const result = selfImprovementManager.approveProposal({
      proposalId: req.params.proposalId,
      ownerId: req.user.userId,
      actorRole: req.user.role,
      decidedBy: req.user.userId,
    });
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const applyProposal = async (req, res, next) => {
  try {
    const result = selfImprovementManager.applyProposal({
      proposalId: req.params.proposalId,
      ownerId: req.user.userId,
      actorRole: req.user.role,
    });
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const rollbackProposal = async (req, res, next) => {
  try {
    const result = selfImprovementManager.rollbackProposal({
      proposalId: req.params.proposalId,
      ownerId: req.user.userId,
      actorRole: req.user.role,
    });
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};
