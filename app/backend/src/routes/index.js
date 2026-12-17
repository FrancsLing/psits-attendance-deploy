import { Router } from "express";
import { getHealth } from "../controllers/healthController.js";
import { sendJson } from "../utils/httpResponse.js";
import { attendanceRouter } from "./attendanceRoutes.js";
import { auditLogRouter } from "./auditLogRoutes.js";
import { authRouter } from "./authRoutes.js";
import { sessionRouter } from "./sessionRoutes.js";
import { userRouter } from "./userRoutes.js";

export const apiRouter = Router();

apiRouter.get("/health", getHealth);
apiRouter.use("/auth", authRouter);
apiRouter.use("/attendance", attendanceRouter);
apiRouter.use("/audit-logs", auditLogRouter);
apiRouter.use("/", userRouter);
apiRouter.use("/", sessionRouter);

apiRouter.use((_req, res) => sendJson(res, 404, { message: "Route not found." }));
