import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: {
    appName: "Wardrobe Manager",
    allowLocalhost: true,
    emailAndPassword: { enabled: true, requireEmailVerification: false },
    socialProviders: { google: { enabled: false } },
  },
  buckets: {
    wardrobe: { access: "private" },
  },
});
