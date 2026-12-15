# turnstile

A library: `src/` holds one directory per subpath export, `todo/` is the app that uses it as a consumer would, through
`turnstile/*` imports only.

- `bun run test` builds `dist/playwright.js`, then runs the library's tests and the to-do app's e2e tests.
- `dist/playwright.js` is committed: Playwright runs in Node, which does not strip types under `node_modules`.
  Rebuild it with `bun run build` after changing `src/playwright` or what it imports.

# Learning more about Effect

This repository uses the Effect Typescript library.

Before writing any Effect code, first read `node_modules/effect/AGENTS.md`
**completely**, and follow the links in the file when required.

If you need to learn more about particular Effect apis and concepts that the
guide doesn't cover, search through the source code in `node_modules/effect/src`.
