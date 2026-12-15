# turnstile

Cloudflare Turnstile for Effect apps: a server verifier, an `effect/ui` widget, an Alchemy widget with test keys under `alchemy dev`, and test fakes that never reach Cloudflare. `todo/` is a small to-do app on a Worker that uses it as a consumer would.

## Requirements

- [Bun](https://bun.sh)
- `effect` 4.2 or later
- `alchemy` and `@alchemy.run/cloudflare`, for `turnstile/alchemy`

## Installation

```sh
bun add github:laroccacharly/turnstile#v0.1.0
```

Subpaths: `turnstile/server`, `turnstile/ui`, `turnstile/alchemy`, `turnstile/shared`, `turnstile/testing` and `turnstile/playwright`.
