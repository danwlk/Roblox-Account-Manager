# Rules for agents

Run `bun install` in a new clone. It turns on the pre-push hook.

| Rule | Enforced by |
| --- | --- |
| A change adds no code comments. Put a reason that matters in the pull request description. | `bun run check:comments`, which the pre-push hook and `fork-checks.yml` run |
| In a `/dstack:lock-in-mode` bug fix, one subagent finds the cause and another writes the fix. The main agent reproduces the bug, plans, and verifies. | Nothing |

When the owner corrects a mistake, fix it, add a row here, and enforce the rule with a check if one can catch it.
