import express from "express";
import {
  listGoals,
  createGoal,
  updateGoal,
  listCuriosityProposals,
  listDecisions,
  getDecision,
  listOutcomes,
  getOutcome,
  listLearningCandidates,
  approveLearningCandidate,
  rejectLearningCandidate,
} from "../controllers/cognitive.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requireOwner } from "../middlewares/role.middleware.js";

const router = express.Router();

router.use(requireAuth, requireOwner);

router.get("/goals", listGoals);
router.post("/goals", createGoal);
router.patch("/goals/:goalId", updateGoal);
router.get("/curiosity", listCuriosityProposals);
router.get("/decisions", listDecisions);
router.get("/decisions/:decisionId", getDecision);
router.get("/outcomes", listOutcomes);
router.get("/outcomes/:outcomeId", getOutcome);
router.get("/learning-candidates", listLearningCandidates);
router.post("/learning-candidates/:candidateId/approve", approveLearningCandidate);
router.post("/learning-candidates/:candidateId/reject", rejectLearningCandidate);

export default router;
