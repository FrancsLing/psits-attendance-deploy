import { Router } from "express";
import {
  getAttendance,
  getMyHistory,
  overrideAttendance,
  timeIn,
  timeOut
} from "../controllers/attendanceController.js";
import { requireAdmin, requireAuth } from "../middlewares/authMiddleware.js";

export const attendanceRouter = Router();

attendanceRouter.get("/my-history", requireAuth, getMyHistory);
attendanceRouter.post("/time-in", requireAuth, timeIn);
attendanceRouter.post("/time-out", requireAuth, timeOut);
attendanceRouter.post("/override", requireAdmin, overrideAttendance);
attendanceRouter.get("/", getAttendance);
