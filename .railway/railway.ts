import { defineRailway, github, preserve, project, service } from "railway/iac";

// This repository manages only its own resources in the environment. Other
// repositories export their own partial name.
// See https://docs.railway.com/infrastructure-as-code#multi-repo-projects
export const partial = "cluesday-scoreboard";

// The port Spring Boot listens on (application.yml: server.port=${PORT:8080}).
// The custom domain must route to the same port, or the edge gets
// "connection refused" and serves "Application failed to respond".
const APP_PORT = 8080;

// Quiz night only: start Tuesday 17:00 IST (11:30 UTC) and stop 12 hours later,
// Wednesday 05:00 IST. Railway only starts the app; AutoShutdownService stops it
// after RUN_FOR, or once the active quiz ends if that is later.
const START_SCHEDULE_UTC = "30 11 * * 2";
const RUN_FOR = "12h";

export default defineRailway(() => {
  const cluesday_scoreboard = service("cluesday-scoreboard", {
    source: github("aakarshsingh/cluesday-scoreboard", { branch: "main" }),
    build: { builder: "DOCKERFILE", dockerfilePath: "Dockerfile" },
    start: "sh run.sh",
    // Railway only routes traffic once "/" answers, so deploys don't 502 during startup.
    healthcheck: "/",
    healthcheckTimeout: 120,
    // Railway forces NEVER on scheduled services; run.sh restarts the app after a crash.
    // Declared only to keep `railway config plan` clean.
    deploy: { cronSchedule: START_SCHEDULE_UTC, restartPolicyType: "NEVER" },
    domains: [{ domain: "cluesday.aakarsh.app", port: APP_PORT }],
    env: {
      PORT: String(APP_PORT),
      RUN_FOR,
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
  return project("cluesday-scoreboard", {
    resources: [cluesday_scoreboard],
  });
});
