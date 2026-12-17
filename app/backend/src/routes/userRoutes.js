import { Router } from "express";
import {
  createAdmin,
  getUsers,
  updateUserRole
} from "../controllers/userController.js";
import { requireAdmin } from "../middlewares/authMiddleware.js";

export const userRouter = Router();

userRouter.get("/users", getUsers);
userRouter.post("/admin/users", requireAdmin, createAdmin);
userRouter.post("/admin/users/:id/role", requireAdmin, updateUserRole);
