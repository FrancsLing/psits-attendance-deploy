import express from "express";
import { FRONTEND_DIR } from "../config/env.js";

/**
 * Serve static frontend files from app/frontend with no-cache headers.
 */
export const staticFilesMiddleware = express.static(FRONTEND_DIR, {
  etag: false,
  index: "index.html",
  setHeaders(res) {
    res.setHeader("Cache-Control", "no-cache");
  }
});
