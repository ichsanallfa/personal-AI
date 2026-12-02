import { goalManager } from "../services/cognitive/goalManager.js";
import { curiosityEngine } from "../services/cognitive/curiosityEngine.js";
import { decisionEngine } from "../services/cognitive/decisionEngine.js";
import { outcomeEvaluator } from "../services/cognitive/outcomeEvaluator.js";
import { learningManager } from "../services/cognitive/learningManager.js";
import { NotFoundError } from "../utils/appError.js";

export const listGoals = async (req, res, next) => {
  try {
    const status = req.query?.status || null;
    const goals = goalManager.listGoals(req.user.userId, { status });
    res.json({ success: true, data: goals });
  } catch (error) {
    next(error);
  }
};

export const createGoal = async (req, res, next) => {
  try {
    const { title, description = "", evidenceIds = [], progress = 0 } = req.body || {};
    const goal = goalManager.createGoal({
      ownerId: req.user.userId,
      title,
      description,
      evidenceIds,
      progress,
    });
    res.status(201).json({ success: true, data: goal });
  } catch (error) {
    next(error);
  }
};

export const updateGoal = async (req, res, next) => {
  try {
    const { progress = null, status = null } = req.body || {};
    let goal;
    if (status) {
      goal = goalManager.transitionGoal({
        goalId: req.params.goalId,
        ownerId: req.user.userId,
        nextStatus: status,
        progress,
      });
    } else {
      goal = goalManager.updateGoalProgress({
        goalId: req.params.goalId,
        ownerId: req.user.userId,
        progress,
      });
    }
    res.json({ success: true, data: goal });
  } catch (error) {
    next(error);
  }
};

export const listCuriosityProposals = async (req, res, next) => {
  try {
    const status = req.query?.status || null;
    const proposals = curiosityEngine.listProposals(req.user.userId, { status });
    res.json({ success: true, data: proposals });
  } catch (error) {
    next(error);
  }
};

export const listDecisions = async (req, res, next) => {
  try {
    const goalId = req.query?.goalId || null;
    const decisions = decisionEngine.listDecisions(req.user.userId, { goalId });
    res.json({ success: true, data: decisions });
  } catch (error) {
    next(error);
  }
};

export const getDecision = async (req, res, next) => {
  try {
    const decision = decisionEngine.getDecision(req.params.decisionId, req.user.userId);
    if (!decision) throw new NotFoundError(`Decision [${req.params.decisionId}] not found`);
    res.json({ success: true, data: decision });
  } catch (error) {
    next(error);
  }
};

export const listOutcomes = async (req, res, next) => {
  try {
    const decisionId = req.query?.decisionId || null;
    const outcomes = outcomeEvaluator.listOutcomes(req.user.userId, { decisionId });
    res.json({ success: true, data: outcomes });
  } catch (error) {
    next(error);
  }
};

export const getOutcome = async (req, res, next) => {
  try {
    const outcome = outcomeEvaluator.getOutcome(req.params.outcomeId, req.user.userId);
    if (!outcome) throw new NotFoundError(`Outcome [${req.params.outcomeId}] not found`);
    res.json({ success: true, data: outcome });
  } catch (error) {
    next(error);
  }
};

export const listLearningCandidates = async (req, res, next) => {
  try {
    const status = req.query?.status || null;
    const candidates = learningManager.listCandidates(req.user.userId, { status });
    res.json({ success: true, data: candidates });
  } catch (error) {
    next(error);
  }
};

export const approveLearningCandidate = async (req, res, next) => {
  try {
    const result = learningManager.reviewCandidate({
      candidateId: req.params.candidateId,
      ownerId: req.user.userId,
      actorRole: req.user.role,
      decision: "approved",
    });
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const rejectLearningCandidate = async (req, res, next) => {
  try {
    const result = learningManager.reviewCandidate({
      candidateId: req.params.candidateId,
      ownerId: req.user.userId,
      actorRole: req.user.role,
      decision: "rejected",
    });
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};
