import express from "express";
import {
  listRuntimeOperations,
  getRuntimeOperation,
  listRuntimeApprovals,
  approveRuntimeApproval,
  rejectRuntimeApproval,
  getRuntimeKillSwitch,
  toggleRuntimeKillSwitch,
} from "../controllers/runtime.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requireOwner } from "../middlewares/role.middleware.js";

const router = express.Router();

router.use(requireAuth);

router.get("/operations", listRuntimeOperations);
router.get("/operations/:operationId", getRuntimeOperation);
router.get("/approvals", listRuntimeApprovals);
router.post("/approvals/:approvalId/approve", requireOwner, approveRuntimeApproval);
router.post("/approvals/:approvalId/reject", requireOwner, rejectRuntimeApproval);
router.get("/kill-switch", getRuntimeKillSwitch);
router.post("/kill-switch", requireOwner, toggleRuntimeKillSwitch);

export default router;
