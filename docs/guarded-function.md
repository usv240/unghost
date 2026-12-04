# The guarded function template

Moved from the root README on Dec 4, 2026, unchanged, so the README stays short. The README links here.

## Use this in your own AWS project

`templates/guarded-function/` is the pattern behind the NPI forwarder, ready for your own work: one public Lambda function URL with a role that writes only its own logs, reserved concurrency (2), CORS to one origin, POST only, a request body cap (1,024 bytes) checked before parsing, a rate limit per client (10 a minute, keyed by a salted hash of the IP) and per instance (60 a minute), logs kept 1 day with counts only, and a monthly budget with an email alert at 80 percent (5 USD by default).

1. Copy `template.json`, `handler.py` and `test_handler.py`, and put your work in `work(body)` in `handler.py`.
2. `python -m pytest test_handler.py` (six tests, no network, no AWS; CI runs them too).
3. Deploy:

   ```text
   aws cloudformation package --template-file template.json --s3-bucket <your bucket> --use-json --output-template-file packaged.json
   aws cloudformation deploy --template-file packaged.json --stack-name <name> --capabilities CAPABILITY_IAM CAPABILITY_AUTO_EXPAND --parameter-overrides FunctionName=<name> AllowOrigin=https://<your site> BudgetEmail=<your address>
   ```

The Kiro power `powers/guarded-function/` walks an agent through the same steps: `kiro-cli powers install ./powers/guarded-function`, then ask "deploy a guarded function". The check itself is a power too: `powers/ghost-check/` (see "Judges: try it", step 6).

Kiro friction found while building this, with steps and suggested fixes: `docs/kiro-feedback.md`.
