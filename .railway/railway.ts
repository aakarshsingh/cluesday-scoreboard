import { defineRailway, github, preserve, project, service } from "railway/iac";

// This repository manages only its own resources in the environment. Other
// repositories export their own partial name.
// See https://docs.railway.com/infrastructure-as-code#multi-repo-projects
export const partial = "cluesday-scoreboard";

// The port Spring Boot listens on (application.yml: server.port=${PORT:8080}).
// The custom domain must route to the same port, or the edge gets
// "connection refused" and serves "Application failed to respond".
const APP_PORT = 8080;

export default defineRailway(() => {
  const cluesday_scoreboard = service("cluesday-scoreboard", {
    source: github("aakarshsingh/cluesday-scoreboard", { branch: "main" }),
    build: { builder: "DOCKERFILE", dockerfilePath: "Dockerfile" },
    start: "java -jar app.jar",
    // Railway only routes traffic once "/" answers, so deploys don't 502 during startup.
    healthcheck: "/",
    healthcheckTimeout: 120,
    domains: [{ domain: "cluesday.aakarsh.app", port: APP_PORT }],
    env: {
      PORT: String(APP_PORT),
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
