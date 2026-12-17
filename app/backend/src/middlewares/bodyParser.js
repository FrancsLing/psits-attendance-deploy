import express from "express";
import { MAX_BODY_BYTES } from "../config/env.js";

/**
 * Parse incoming JSON request bodies up to MAX_BODY_BYTES.
 */
export const jsonBodyParser = express.json({ limit: MAX_BODY_BYTES });
