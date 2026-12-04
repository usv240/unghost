# The NPI forwarder

Moved from the root README on Dec 4, 2026, unchanged, so the README stays short. The README links here.

## Check a real NPI on the page

The NPPES NPI Registry API sends no CORS header, so a web page cannot read its answer. The NPI forwarder is one AWS Lambda function URL that takes `POST {"npi": "<10 digits>"}`, checks the NPI check digit, asks `https://npiregistry.cms.hhs.gov/api/?version=2.1&number=<npi>` once, and returns the registry's JSON unchanged. Since spec 09 (decision 0007) it also answers, in the headers `x-unghost-deactivated-on` and `x-unghost-deactivation-file`, whether the current NPPES Deactivation File lists the NPI; it reads that file from CMS into memory at a cold start (360,673 rows in the Nov 9, 2026 file, `.kiro/specs/02-ghost-check/design.md`) and again after 24 hours, and writes no NPI anywhere:

```text
https://suapjngyddrtnaudoqmhf4onyu0mrekb.lambda-url.us-east-1.on.aws/
```

It stores nothing and logs only counts, never the NPI, an IP address or a body (`services/npi-forwarder/handler.py`). Its guards are in `infra/npi-forwarder/template.json`: a role that can write only its own logs and traces, reserved concurrency 2, CORS from `https://usv240.github.io` only, 10 checks a minute per client and 60 per instance, logs kept 1 day, and the AWS account's budget alerts. The page runs the same Python check on the returned JSON, as a live check with that one reply (`apps/web/src/engine/live.ts`). The page does not hold the NUCC code set (its license forbids redistribution), so the specialty shows as not checked there; the command-line tool below checks it. A cold start of the function, with the Deactivation File parse, took 13.8 seconds at 1,024 MB on Dec 4, 2026; later requests took 0.3 seconds (spec 09 task 3.2 notes in `.kiro/specs/09-real-records/tasks.md`). Decision 0005 (`docs/decisions/0005-mcp-server-and-npi-forwarder.md`) records why it exists.

To deploy your own copy, with the AWS CLI, from the repository root (it was deployed this way on Dec 3, 2026):

```text
aws cloudformation package --template-file infra/npi-forwarder/template.json --s3-bucket <a bucket you own> --use-json --output-template-file out/npi-forwarder-packaged.json
aws cloudformation deploy --template-file out/npi-forwarder-packaged.json --stack-name unghost-npi-forwarder --capabilities CAPABILITY_IAM CAPABILITY_AUTO_EXPAND
```

Then put the `FunctionUrl` output in `apps/web/build.config.json` as `npiForwarderUrl`, and your page's origin in `AllowOrigins` in the template.
