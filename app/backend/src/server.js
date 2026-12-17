import express from "express";
import { HOST, PORT } from "./config/env.js";
import { jsonBodyParser } from "./middlewares/bodyParser.js";
import { corsMiddleware } from "./middlewares/cors.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { staticFilesMiddleware } from "./middlewares/staticFiles.js";
import { startJsonServerIfNeeded } from "./repositories/databaseRepository.js";
import { apiRouter } from "./routes/index.js";
import { sendJson, sendText } from "./utils/httpResponse.js";

/**
 * Create and configure the Express application instance.
 */
export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use(corsMiddleware);
  app.use(jsonBodyParser);
  app.use("/api", apiRouter);
  app.use(staticFilesMiddleware);

  app.use((req, res) => {
    if (req.method === "GET") {
      return sendText(res, 404, "Not found.");
    }
    return sendJson(res, 404, { message: "Route not found." });
  });

  app.use(errorHandler);
  return app;
}

const app = createApp();
const jsonServerHandle = await startJsonServerIfNeeded();

const server = app.listen(PORT, HOST, () => {
  console.log(
    `Express API running at http://${HOST}:${PORT} (JSON Server: ${jsonServerHandle.url})`
  );
});

async function shutdown() {
  await new Promise((resolve) => server.close(() => resolve()));
  await jsonServerHandle.close();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
