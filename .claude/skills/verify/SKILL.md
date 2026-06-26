---
name: verify
description: Lint and test the codebase to validate changes. Run after edits to catch issues before committing.
---

Run the following commands in sequence and report any failures:

1. `npm run lint` — check for ESLint errors
2. `npm test` — run Vitest test suite

If either step fails, show the relevant output and suggest fixes. Do not proceed to the next step if the previous one fails.
