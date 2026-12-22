import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// The limit tests make hundreds of requests, so a busy machine needs more than the usual 5 seconds.
export default defineConfig({ plugins: [react()], test: { testTimeout: 20_000 } });
