import { Router } from "express";
import {
  createSession,
  deleteSession,
  getActiveEvents,
  getSessionById,
  getSessions,
  updateSession
} from "../controllers/sessionController.js";
import { requireAdmin } from "../middlewares/authMiddleware.js";

export const sessionRouter = Router();

sessionRouter.get("/sessions", getSessions);
sessionRouter.post("/sessions", createSession);
sessionRouter.get("/sessions/:id", getSessionById);
sessionRouter.patch("/sessions/:id", requireAdmin, updateSession);
sessionRouter.put("/sessions/:id", requireAdmin, updateSession);
sessionRouter.delete("/sessions/:id", requireAdmin, deleteSession);
sessionRouter.get("/events/active", getActiveEvents);
