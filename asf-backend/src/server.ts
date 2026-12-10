import app from "./app.js";
import { dbConnect } from "./config/db.js";
import config from "./config/env.js";

const PORT: number = config.port as number || 5000;

const startServer = async (): Promise<void> => {
  try {
    // Connect MongoDB first
    await dbConnect();

    // Then start Express
    if (!process.env.VERCEL) {
      app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
      });
    }
  } catch (err) {
    console.error("Server startup failed:", err);
    // On Vercel keep the process alive; the next request tries again.
    if (!process.env.VERCEL) process.exit(1);
  }
};

startServer();

export default app;
