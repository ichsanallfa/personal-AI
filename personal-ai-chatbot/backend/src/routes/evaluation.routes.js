import express from "express";
import {
  listTraces,
  getTrace,
  listReflections,
  createReflection,
  listProposals,
  getProposal,
  createProposal,
  evaluateProposalSandbox,
  requestProposalApproval,
  approveProposal,
  applyProposal,
  rollbackProposal,
} from "../controllers/evaluation.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requireOwner } from "../middlewares/role.middleware.js";

const router = express.Router();

router.use(requireAuth, requireOwner);

router.get("/traces", listTraces);
router.get("/traces/:traceId", getTrace);
router.get("/reflections", listReflections);
router.post("/reflections", createReflection);
router.get("/proposals", listProposals);
router.get("/proposals/:proposalId", getProposal);
router.post("/proposals", createProposal);
router.post("/proposals/:proposalId/sandbox", evaluateProposalSandbox);
router.post("/proposals/:proposalId/request-approval", requestProposalApproval);
router.post("/proposals/:proposalId/approve", approveProposal);
router.post("/proposals/:proposalId/apply", applyProposal);
router.post("/proposals/:proposalId/rollback", rollbackProposal);

export default router;
