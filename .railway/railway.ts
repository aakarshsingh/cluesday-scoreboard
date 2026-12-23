import { defineRailway, github, image, preserve, project, service } from "railway/iac";

// This repository manages only its own resources in the environment. Other
// repositories export their own partial name.
// See https://docs.railway.com/infrastructure-as-code#multi-repo-projects
export const partial = "cluesday-scoreboard";

// The port Spring Boot listens on (application.yml: server.port=${PORT:8080}).
// The custom domain must route to the same port, or the edge gets
// "connection refused" and serves "Application failed to respond".
const APP_PORT = 8080;

const APP_URL = "https://cluesday.aakarsh.app/";

// The app sleeps when idle and wakes on a visit. On quiz night it stays awake from
// Tuesday 16:50 to Wednesday 05:00 IST: the wake-up service visits it at 16:55 and
// 17:05 IST, and KeepAwakeService stops it from going back to sleep.
const WAKE_SCHEDULE_UTC = "25,35 11 * * 2";
const AWAKE_FROM_IST = "0 50 16 * * TUE"; // Spring cron: starts with seconds
const AWAKE_FOR = "PT12H10M";

export default defineRailway(() => {
  const cluesday_scoreboard = service("cluesday-scoreboard", {
    source: github("aakarshsingh/cluesday-scoreboard", { branch: "main" }),
    build: { builder: "DOCKERFILE", dockerfilePath: "Dockerfile" },
    start: "java -jar app.jar",
    // Railway only routes traffic once "/" answers, so deploys don't 502 during startup.
    healthcheck: "/",
    healthcheckTimeout: 120,
    deploy: { sleepApplication: true },
    domains: [{ domain: "cluesday.aakarsh.app", port: APP_PORT }],
    env: {
      PORT: String(APP_PORT),
      APP_URL, // KeepAwakeService opens this to stay awake
      AWAKE_FROM: AWAKE_FROM_IST,
      AWAKE_FOR,
      // Postgres is a separate Railway service; reference its variables.
      PGHOST: "${{Postgres.PGHOST}}",
      PGPORT: "${{Postgres.PGPORT}}",
      PGDATABASE: "${{Postgres.PGDATABASE}}",
      PGUSER: "${{Postgres.PGUSER}}",
      PGPASSWORD: "${{Postgres.PGPASSWORD}}",
      // Secrets set in the dashboard — keep whatever value is there.
      ADMIN_USER: preserve(),
      ADMIN_PASS: preserve(),
    },
  });
  const wake_up = service("cluesday-wake-up", {
    source: image("curlimages/curl:8.24.0"),
    // The first request to a sleeping app can fail, so keep trying for a few minutes.
    start: `curl -fsS -o /dev/null --max-time 60 --retry 15 --retry-delay 10 --retry-all-errors ${APP_URL}`,
    // Railway sets NEVER on scheduled services; declared to keep the plan clean.
    deploy: { cronSchedule: WAKE_SCHEDULE_UTC, restartPolicyType: "NEVER" },
  });
  return project("cluesday-scoreboard", {
    resources: [cluesday_scoreboard, wake_up],
  });
});
