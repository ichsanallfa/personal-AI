import express from "express";
import { handleTts } from "../controllers/tts.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router = express.Router();

router.get("/", requireAuth, handleTts);
router.post("/", requireAuth, handleTts);

export default router;
