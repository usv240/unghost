# Ghost check

This power checks one provider directory listing against federal public records and says whether it looks like a ghost: a provider who is not where the directory says, is not who it says, or does not exist. It is the check behind Unghost (https://github.com/usv240/unghost).

## What it gives you

- Three read-only MCP tools from the `unghost` server: `list_demo_listings`, `check_listing` and `explain_score`.
- The skill `check-a-listing`: the steps to check a listing and read the answer.
- The steering `cited-verdicts.md`: how to talk about a result without saying more than the records show.
- References: the ten signals with their points and the score rule (`skills/check-a-listing/references/signals.md`), and the NPPES API and Deactivation File (`references/nppes.md`).

## Setup

The server runs from a clone of the Unghost repository with [uv](https://docs.astral.sh/uv/) and Python 3.12:

```text
git clone https://github.com/usv240/unghost
cd unghost
uv sync
```

Set `UNGHOST_REPO` to the clone's absolute path before starting Kiro. The six demo listings and their recorded registry replies are synthetic and need no network.

## Where to start

Ask "Check the demo listing ghost-deactivated" or "Is this listing a ghost?" with the listing's fields. The `check-a-listing` skill walks through it. Read `cited-verdicts.md` before you summarize any result.
