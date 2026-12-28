# GO browser save regression

Requires the game's normal Node/npm dependencies and Python Playwright with its
Chromium browser installed. To use an existing Chromium binary, set
`GO_QA_CHROME` to its absolute path.

From the game directory, export the real launcher-targeted GO client:

```sh
NEXT_PUBLIC_BLUE_LAUNCHER=true NEXT_PUBLIC_BASE_PATH=/blue/games/knopik-go GITHUB_PAGES=true npm run build
python tests/browser/cloud-save-switch.py . out
```

The driver intercepts every HTTP request in fresh isolated browser contexts.
Only static files in the local export are served, from a synthetic loopback
origin. It injects a synthetic SDK before the GO client starts; it never
contacts Supabase and never requires credentials or actual save data.

The test covers a successful recovery, matching newer revision, conflicting
copy, delayed reads/acknowledgments, a second account with its own pending save
while the first account is still writing, a rejected old request, and the same
account revisited after switching away (whether its prior read, commit, or
acknowledgment is still outstanding). It checks the real menu/conflict screen,
browser storage, exact write count, account ownership, and synthetic server
revisions. Scenario names can be passed as extra arguments.
