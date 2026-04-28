# tsmini-remove-technical-fields

A coding-agent eval task from [ugly-studio](https://github.com/Effective-Nihilists). The `main` branch is the starting state — the same fixture an agent sees on turn 0.

**Kind:** `bug-fix`  •  **Tags:** `ts`, `vitest`, `tsmini`, `bug-fix`, `extracted-from-tutanota`

## Prompt

> Read TICKET.md, then read src/EntityUtils.ts and the failing tests in test/. Implement the stub function so every test passes. Do not modify test files. Run `npx vitest run` locally to verify.

## Success criteria

src/EntityUtils.ts implementation makes every test in test/EntityUtils.test.ts pass and tsc --noEmit succeeds, with no test files modified.

## Budget

- Max turns: 30
- Max cost (USD): 1.5
- Timeout: 720s

## Branches

Each eval run pushes a branch named `<model-slug>-<unix-timestamp>` (e.g. `opus-4-7-1745764987`, `auto-1745765012`). Diff any branch against `main` to see what that model produced.

## Local run

```bash
npm install
npm test  # if defined — see package.json
```

## Grading

If `eval/check.ts` exists, the eval harness runs it after the agent finishes. It returns a deterministic pass/fail scorecard.
