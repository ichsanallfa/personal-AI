import { runtimeManager } from "../services/runtime/runtimeManager.js";
import { approvalManager } from "../services/runtime/approvalManager.js";

export const listRuntimeOperations = async (req, res, next) => {
  try {
    const status = req.query?.status || null;
    const operations = runtimeManager.listOperations(req.user.userId, { status });
    res.json({ success: true, data: operations });
  } catch (error) {
    next(error);
  }
};

export const getRuntimeOperation = async (req, res, next) => {
  try {
    const details = runtimeManager.inspectOperation(req.params.operationId, req.user.userId);
    res.json({ success: true, data: details });
  } catch (error) {
    next(error);
  }
};

export const listRuntimeApprovals = async (req, res, next) => {
  try {
    const status = req.query?.status || null;
    const approvals = approvalManager.listApprovals(req.user.userId, { status });
    res.json({ success: true, data: approvals });
  } catch (error) {
    next(error);
  }
};

export const approveRuntimeApproval = async (req, res, next) => {
  try {
    const result = await runtimeManager.approveAndResume({
      approvalId: req.params.approvalId,
      ownerId: req.user.userId,
      actorRole: req.user.role,
      decidedBy: req.user.userId,
    });
    if (!result.accepted && result.status === "expired") {
      return res.status(409).json({
        success: false,
        error: { code: "APPROVAL_EXPIRED", message: "Approval has expired" },
        data: result,
      });
    }
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const rejectRuntimeApproval = async (req, res, next) => {
  try {
    const reason = typeof req.body?.reason === "string" && req.body.reason.trim()
      ? req.body.reason.trim()
      : "approval_rejected";
    const result = runtimeManager.rejectApproval({
      approvalId: req.params.approvalId,
      ownerId: req.user.userId,
      actorRole: req.user.role,
      decidedBy: req.user.userId,
      reason,
    });
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getRuntimeKillSwitch = async (req, res, next) => {
  try {
    res.json({ success: true, data: { enabled: runtimeManager.isKillSwitchActive() } });
  } catch (error) {
    next(error);
  }
};

export const toggleRuntimeKillSwitch = async (req, res, next) => {
  try {
    const { enabled } = req.body || {};
    if (enabled !== undefined && typeof enabled !== "boolean") {
      return res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "enabled must be a boolean when provided" },
      });
    }
    const active = runtimeManager.setKillSwitch(enabled);
    res.json({ success: true, data: { enabled: active } });
  } catch (error) {
    next(error);
  }
};
