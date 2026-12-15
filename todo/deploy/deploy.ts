// `bun run deploy`: checks and tests, builds the UI, deploys the Worker on the host of TODO_URL with this checkout's
// commit as DEPLOY_VERSION, then waits for TODO_URL/health to answer it. Secrets come from the vault, then the OS
// keyring, where `bun run deploy login` keeps them. The Cloudflare token needs Turnstile Sites Write too.

import * as Deploy from "effect-lib/deploy"

Deploy.run(
  {
    app: "turnstile-todo",
    secrets: [...Deploy.Cloudflare.deploySecrets()],
    verification: Deploy.Cloudflare.workerHealth("TODO_URL"),
    preflight: [
      ["bun", "run", "--cwd", "..", "typecheck"],
      ["bun", "run", "--cwd", "..", "lint"],
      ["bun", "run", "--cwd", "..", "test"],
    ],
    build: ["bun", "run", "build"],
  },
  { version: "0.1.0" },
)
