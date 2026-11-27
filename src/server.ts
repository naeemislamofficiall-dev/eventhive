import app from "./app.js";
import { env } from "./config/env.js";

// On Vercel the platform invokes the exported app; locally we listen on PORT.
if (!process.env.VERCEL) {
  app.listen(env.PORT, () => {
    console.log(`EventHive API listening on port ${env.PORT}`);
  });
}

export default app;
