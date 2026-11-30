import app from "./app.js";
import { env } from "./config/env.js";

if (!process.env.VERCEL) {
  app.listen(env.PORT, (error?: Error) => {
    if (error) {
      console.error("Failed to start server:", error);
      process.exit(1);
    }
    console.log(`EventHive API listening on port ${env.PORT}`);
  });
}

export default app;
