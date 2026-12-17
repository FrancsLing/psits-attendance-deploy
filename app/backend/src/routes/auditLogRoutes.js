import { Router } from "express";
import { getAuditLogs } from "../controllers/auditLogController.js";
import { requireAdmin } from "../middlewares/authMiddleware.js";

export const auditLogRouter = Router();

auditLogRouter.get("/", requireAdmin, getAuditLogs);
