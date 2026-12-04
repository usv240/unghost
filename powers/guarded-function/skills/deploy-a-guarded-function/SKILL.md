---
name: deploy-a-guarded-function
description: Deploy one public AWS Lambda function URL with least privilege, reserved concurrency, CORS to one origin, a body cap, a per-client rate limit, 1-day logs and a budget alert, from the Unghost template. Use when someone wants a small public endpoint on AWS that cannot run up a bill.
---

# Deploy a guarded function

The template and handler are in `templates/guarded-function/` of https://github.com/usv240/unghost. They are the pattern of the Unghost NPI forwarder (`infra/npi-forwarder/template.json`), which has run in production since Dec 3, 2026.

## Step 1: Copy the three files

Copy `template.json`, `handler.py` and `test_handler.py` into a new folder of the user's project.

## Step 2: Put the user's work in `work`

Replace the body of `work(body)` in `handler.py`. It gets one parsed JSON object and returns one JSON object. Keep the guards above it unchanged. Never log the body or the answer.

## Step 3: Run the tests

`python -m pytest test_handler.py`. They need no network and no AWS.

## Step 4: Deploy

```text
aws cloudformation package --template-file template.json --s3-bucket <a bucket the user owns> --use-json --output-template-file packaged.json
aws cloudformation deploy --template-file packaged.json --stack-name <name> --capabilities CAPABILITY_IAM CAPABILITY_AUTO_EXPAND --parameter-overrides FunctionName=<name> AllowOrigin=https://<site> BudgetEmail=<address>
```

Ask the user before deploying: it creates resources in their account.

## What each guard does

| Guard | Where | Default |
|---|---|---|
| Role writes only its own log group | `template.json`, `FunctionRole` | no other permission |
| Reserved concurrency | `template.json`, `ReservedConcurrency` | 2 |
| CORS to one origin, POST only, no credentials | `template.json`, `FunctionUrlConfig` | the `AllowOrigin` parameter |
| Body cap before parsing | `handler.py`, `MAX_REQUEST_BYTES` | 1,024 bytes |
| Rate limit per client, keyed by a salted hash of the IP | `handler.py`, `PER_CLIENT` | 10 a minute |
| Rate limit per instance | `handler.py`, `PER_INSTANCE` | 60 a minute |
| Logs | `template.json`, `LogGroup` | kept 1 day, counts only |
| Budget alert | `template.json`, `Budget` | email at 80 percent of 5 USD a month |
