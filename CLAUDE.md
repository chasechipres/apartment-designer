# CLAUDE.md

apartment-designer: furnish and decorate an apartment in 3D from its floor plan. TypeScript and three.js on WebGPU, built with Vite.
One codebase, two builds: a demo page with no sign-in and no AI, and a Claude page where each visitor's own Claude plan does the AI
work. See README.md for setup.

## Rules

- **No AI attribution** in commits, PR titles or PR descriptions. The commit-msg hook and the `pr-text` check refuse it.
  Cloud sessions add a footer to every PR description they write, and can't take it out: `pr-text` removes it by itself.
- **Turn the hooks on in a fresh clone:** `git config core.hooksPath .githooks`. In a cloud session, also set this
  clone's `user.name` and `user.email` to the ones in `git log`: they start as Claude's, and the hooks refuse that.
- **Don't push to find out whether something works.** The pre-push hook runs the quick checks, so failures show up there
  and not in my inbox. A workflow for trying something out starts by hand or from a PR label, never on every push, and never on a Mac.
- **Update README.md in the same commit** as any change to what this does or how to run it.
- **Branch and pull request for every change**, squash-merged, and only with my go-ahead.
- **Keep it free.** No paid APIs, no API keys in the browser, free hosting only.
- **Never invent a product link.** A link shown to people came back from a search as a source, or is plainly labeled a search.
  Don't scrape shops: Amazon's and IKEA's terms forbid it.
- **Plans are private.** A floor plan or photo of a real home never goes into the repo. Examples are invented.
- **Everything is in inches**, measured inside the walls. Convert to meters only where three.js needs it.
- **Keep both builds in step.** A change to the app goes to the demo and to the Claude page in the same release.
