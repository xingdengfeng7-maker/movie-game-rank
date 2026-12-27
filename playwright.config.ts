import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";

const chrome = process.platform === "win32" && existsSync("C:/Program Files/Google/Chrome/Application/chrome.exe");
const baseURL = "http://127.0.0.1:3210";
const browser = process.env.PLAYWRIGHT_BROWSER ?? "chromium";
if (browser !== "chromium" && browser !== "webkit" && browser !== "firefox") {
  throw new Error("PLAYWRIGHT_BROWSER 应为 chromium、webkit 或 firefox");
}

export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL,
    browserName: browser,
    channel: browser === "chromium" ? process.env.PLAYWRIGHT_CHANNEL || (chrome ? "chrome" : undefined) : undefined,
    viewport: { width: 1440, height: 1400 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3210",
    url: baseURL,
    env: { TMDB_API_KEY: "" },
  },
});
