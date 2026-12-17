
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const PORT = Number(process.env.PORT) || 3000;
export const HOST = process.env.HOST || "0.0.0.0";
export const FRONTEND_DIR = path.resolve(__dirname, "../../../frontend");
export const DB_PATH = path.resolve(__dirname, "../../../data/json_data/db.json");
export const MAX_BODY_BYTES = 64 * 1024;
export const TIMEOUT_CODE_WINDOW_MS = 5 * 60 * 1000;
export const EARTH_RADIUS_METERS = 6371000;

export const JSON_SERVER_HOST = process.env.JSON_SERVER_HOST || "127.0.0.1";
export const JSON_SERVER_PORT = Number(process.env.JSON_SERVER_PORT) || 3001;
export const JSON_SERVER_URL = (
  process.env.JSON_SERVER_URL || `http://${JSON_SERVER_HOST}:${JSON_SERVER_PORT}`
).replace(/\/+$/, "");
export const AUTO_START_JSON_SERVER = process.env.AUTO_START_JSON_SERVER !== "false";

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-User-Id"
};