import { Hono } from "hono";
import { handle } from "hono/vercel";
import {
  createConfiguredArcadeRoutes,
  createConfiguredChessAdminRoutes,
  createConfiguredChessCronRoutes,
  createConfiguredChessRoutes,
  createConfiguredGameRoutes,
  createConfiguredLudoCronRoutes,
  createConfiguredLudoRoutes,
  createConfiguredMatchRoutes,
  createConfiguredMergeRelayRoutes,
  createConfiguredSolitaireRoutes,
} from "./games";
import aiRoutes from "./routes/ai";
import authRoutes from "./routes/auth";
import { authTokenRoutes } from "./routes/auth-tokens";
import chatRoutes from "./routes/chat";
import configRoutes from "./routes/config";
import profileRoutes from "./routes/profile";

const app = new Hono();

app.use("/*", async (c, next) => {
  c.header("Access-Control-Allow-Origin", "*");
  c.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  c.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (c.req.method === "OPTIONS") {
    return c.newResponse(null, 204);
  }
  await next();
});

app.get("/", (c) => {
  return c.json({ message: "Hono API is running" });
});

app.get("/health", (c) => {
  return c.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.route("/auth", authRoutes);
app.route("/auth", authTokenRoutes);
app.route("/ai", aiRoutes);
app.route("/chat", chatRoutes);
app.route("/profile", profileRoutes);
app.route("/config", configRoutes);
// Match service routes first: `internal` and `match` are reserved segments under /games.
app.route("/games", createConfiguredMatchRoutes());
app.route("/games/merge_relay", createConfiguredMergeRelayRoutes());
app.route("/games/ludo", createConfiguredLudoRoutes());
app.route("/games/ludo/cron", createConfiguredLudoCronRoutes());
app.route("/games/chess/cron", createConfiguredChessCronRoutes());
app.route("/games/chess/admin", createConfiguredChessAdminRoutes());
app.route("/games/chess", createConfiguredChessRoutes());
app.route("/games/arcade", createConfiguredArcadeRoutes());
app.route("/games/solitaire", createConfiguredSolitaireRoutes());
app.route("/games", createConfiguredGameRoutes());

app.onError((err, c) => {
  console.error("Error:", err);
  return c.json({ error: "Internal server error", message: err.message }, 500);
});

export { app };
export default handle(app);
