# Kiro friction log

Every entry is something this project ran into, with the record it is written in. Severity: high (a feature did not do its job), medium (it worked with a manual step), low (a rough edge). Nothing here has been filed outside this repository; the owner decides what to send.

Version: Kiro CLI 3.8.1 on Windows 11, PowerShell, Dec 2 to Dec 4, 2026; before that the Kiro IDE, Nov 7 to Dec 2, 2026.

| # | Severity | What happened | Record |
|---|---|---|---|
| 1 | high | The task-complete hook never fires in the CLI | `.kiro/README.md`, "The Kiro CLI runs of Dec 2 and 3, 2026" |
| 2 | high | A cloud sandbox reports "allow all" and then refuses GitHub and GitHub Pages with HTTP 403 | `docs/agent-runs/cloud-2026-12-03.md` |
| 3 | medium | `--cloud --repo` needs a connected source provider, found out only at run time | `docs/agent-runs/cloud-2026-12-03.md`, attempt 1 |
| 4 | medium | Hook files load once, when a session starts | `.kiro/README.md`, the trace paragraph |
| 5 | medium | File Save hooks do not fire for files changed from the shell | `.kiro/specs/09-real-records/tasks.md`, task 5.2 and 7.1 notes |
| 6 | low | A user-triggered hook has no way to start from the CLI | `.kiro/README.md`, the removed `design-inspector` hook |

## 1. The task-complete hook never fires in the CLI

Steps: in the IDE, a hook on the task-complete event commits each finished spec task (`.kiro/hooks/`, `task-complete-commit`). Run the same spec's tasks from `kiro-cli chat` and finish a task.

What happens: the hook does not run. From 2026-12-02T02:53Z to 2026-12-03T05:37Z the hook trace shows 0 firings and 50 runs of `scripts/kiro/task_commit.py` by hand. There is no message; the commit is missing.

Suggested fix: have the CLI emit the same task-complete event when the agent marks a task done in `tasks.md`, or print a warning at session start that lists hook events this client never emits.

## 2. The cloud sandbox reports "allow all" and refuses public hosts

Steps: `kiro-cli chat --cloud --no-interactive --trust-all-tools "git clone https://github.com/usv240/unghost ..."` (session `f0933672-ebe2-4e52-8ba6-f1405193110b`, Dec 3, 2026).

Exact messages: the session printed `[sandbox] Sandbox is on. Current network mode: allow all. Outbound network access is open.`, then `HTTP 403: Forbidden` for `raw.githubusercontent.com`, `github.com` and `usv240.github.io`, and `curl: (7) CONNECT tunnel failed, response 403` (proxy header `Server: squid/6.13`).

Suggested fix: when GitHub traffic goes through the source-provider gateway, say so in the sandbox banner ("GitHub hosts need a connected source provider"), and let public GitHub Pages sites through as the banner promises.

## 3. `--cloud --repo` needs a connected source provider

Steps: `kiro-cli chat --cloud --repo usv240/unghost --no-interactive --trust-all-tools "<job>"`.

Exact message: `error: Attaching a repository (--repo) requires a connected source provider. Connect one at https://app.kiro.dev/settings/general, then re-run.`

Suggested fix: the message is clear. A `kiro-cli cloud doctor` (or a check at `kiro-cli login`) that lists what cloud features need before the first run would save the round trip.

## 4. Hook files load once, when a session starts

Steps: start a CLI session, change a file in `.kiro/hooks/`, save a file the hook matches.

What happens: the old hook runs (or none, for a new one) until the next session. No message says the hook file changed.

Suggested fix: reload hook files when they change, or print "hooks changed, restart the session to apply them".

## 5. File Save hooks do not fire for files changed from the shell

Steps: the `copy-rules` hook is a File Save hook on `content/**`. Change `content/haunted-directory/first-screen.json` with a PowerShell command in a CLI session.

What happens: the hook does not run, so the copy rules are not checked; this project runs `scripts/kiro/copy_lint.py` by hand and says so in the task notes. Saves through the edit tool do fire it (trace line of 2026-12-03T17:30:11Z).

Suggested fix: a "Files changed by a shell command" event, or File Save matching on the files a shell command changed in the workspace (git status before and after).

## 6. A user-triggered hook cannot start from the CLI

Steps: a `userTriggered` hook such as `design-inspector.kiro.hook` shows a button in the IDE. In the CLI there is no command for it.

What happens: the hook never ran in the CLI; this project moved its prompt into `steering/design-inspection.md` and removed the hook (spec 08 task 7.2).

Suggested fix: a `/hooks run <name>` slash command in the CLI.
