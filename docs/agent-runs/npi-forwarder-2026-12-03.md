# NPI forwarder run record, Dec 3, 2026

Spec 08 task 5.5 (08:6.4, 08:6.8, 08:6.9). Template: `infra/npi-forwarder/template.json`; code: `services/npi-forwarder/handler.py`.

## Deploy

From the repository root, with the account's existing AWS CLI credentials. The package step ran on a copy of the handler under `out/npi-forwarder-build/` (gitignored), so no `__pycache__` folder was uploaded. The bucket is the account's existing SAM-managed source bucket in us-east-1, the one the What Haunts This House function uses.

```text
aws cloudformation package --template-file out/npi-forwarder-build/template.json --s3-bucket <the account's SAM source bucket> --s3-prefix unghost-npi-forwarder --use-json --output-template-file out/npi-forwarder-build/packaged.json --region us-east-1
aws cloudformation deploy --template-file out/npi-forwarder-build/packaged.json --stack-name unghost-npi-forwarder --capabilities CAPABILITY_IAM CAPABILITY_AUTO_EXPAND --region us-east-1 --tags project=unghost env=prod component=api spec=08
Successfully created/updated stack - unghost-npi-forwarder
```

Stack `unghost-npi-forwarder`, `CREATE_COMPLETE`. Function URL:

```text
https://suapjngyddrtnaudoqmhf4onyu0mrekb.lambda-url.us-east-1.on.aws/
```

After the security scan below, the template gained X-Ray tracing and was deployed again (`UPDATE_COMPLETE`). `aws lambda get-function-configuration` then gave tracing `Active`, runtime `python3.12`, 128 MB, timeout 10 s, and `get-function-concurrency` gave reserved concurrency 2.

## One live test with a real NPI, written to no file

In one PowerShell command, the NPPES API was searched for one psychologist in Oregon (`taxonomy_description=Psychologist&state=OR&limit=1`). The first result's NPI was held in a shell variable, never printed, sent once to the function URL with `Origin: https://usv240.github.io`, compared, and the variable removed. The command printed only these lines:

```text
found one NPI: True
status 200, 771 ms, bytes 1644, result_count 1, same number returned: True, CORS allow-origin: https://usv240.github.io
direct NPPES CORS header: []; body identical to the forwarder: True
```

So the forwarder returned the registry's body byte for byte, with the CORS header the registry itself does not send.

Refusals, each with no request to NPPES:

```text
bad check digit: 400  acao=[https://usv240.github.io]
extra key: 400  acao=[https://usv240.github.io]
GET: 405  acao=[https://usv240.github.io]
other origin: 400  acao=[]
```

The last line shows CORS working as CORS does: a request from another origin gets no `access-control-allow-origin` header, so a browser on that origin cannot read the answer. A script can still call the function, which is why it also has the rate limit and reserved concurrency 2.

## What the function logged

`aws logs filter-log-events --log-group-name /aws/lambda/unghost-npi-forwarder`, 15 seconds later: 21 events, of which these 5 are the function's own lines. The rest are the Lambda platform's START, END and REPORT lines.

```json
{"event": "npi_forward", "outcome": "ok", "counts": {"ok": 1, "refused": 0, "limited": 0, "upstream_error": 0}}
{"event": "npi_forward", "outcome": "refused", "counts": {"ok": 1, "refused": 1, "limited": 0, "upstream_error": 0}}
{"event": "npi_forward", "outcome": "refused", "counts": {"ok": 1, "refused": 2, "limited": 0, "upstream_error": 0}}
{"event": "npi_forward", "outcome": "refused", "counts": {"ok": 1, "refused": 3, "limited": 0, "upstream_error": 0}}
{"event": "npi_forward", "outcome": "refused", "counts": {"ok": 1, "refused": 4, "limited": 0, "upstream_error": 0}}
```

`lines with a 10-digit run: 0`, `lines with an IPv4 address: 0`.

## The published AWS Security Analyzer power on the function

Installed as `docs/agent-runs/power-2026-12-03.md` records. It was run from a separate Kiro CLI chat in an empty folder, so only the installed powers supplied its tools. The prompt asked for a read-only scan of this function, its URL, its role and its log group in us-east-1, with no account ids in the answer:

```text
kiro-cli chat --no-interactive --trust-all-tools --model claude-opus-5.5 "Use the AWS Security Analyzer power for a narrow, read-only General Security Scan. Scope, already confirmed: region us-east-1, only the Lambda function unghost-npi-forwarder, its function URL, its execution role and its CloudWatch log group /aws/lambda/unghost-npi-forwarder. ..."
```

The power read its scan workflow and check catalog, then called `@aws-mcp/aws___run_script` twice with read-only Lambda, IAM and Logs calls. Exit code 0. Its answer, as printed, with the console's mangled dashes shown as "to" and "...":

```text
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[tool] Kiro Powers
[tool] status: InProgress
[tool] status: Completed
[tool] Locate the scan workflow steering file
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] List headings in scan workflow
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
Now the catalog check definitions for the relevant checks (1 to 6, 44, 53 to 60, 160 to 163).
[tool] Pull relevant check definitions from the catalog
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Tool Load
[tool] status: Completed
[tool] @aws-mcp/aws___run_script
[tool] status: InProgress
[tool] status: Completed
[tool] @aws-mcp/aws___run_script
[tool] status: InProgress
[tool] status: Completed
I scanned the four resources in us-east-1 using read-only calls only: one `run_script` with Lambda `Get*`/`List*`, IAM `GetRole`/`List*`/`GetRolePolicy` and Logs `DescribeLogGroups`. Nothing in the account changed and I wrote no files. One finding fails and five are warnings.
| # | Check | Status | Severity | Resource | One-line remediation |
|---|---|---|---|---|---|
| 1 | 58 `LambdaFunctionUrlNoAuth` | FAIL | High | function URL of `unghost-npi-forwarder` | Set the URL's `AuthType` to `AWS_IAM` and put CloudFront with OAC (and WAF rate limiting) in front of it, or check a signed token in the handler. |
| 2 | 59 `LambdaNoCodeSigning` | WARN | Medium | `unghost-npi-forwarder` | Attach a code-signing config backed by an AWS Signer profile, with the policy set to `Enforce`. |
| 3 | 3 `missingPermissionsBoundaries` | WARN | Medium | role `unghost-npi-forwarder-FunctionRole-...` | Attach a permissions boundary that caps the role at CloudWatch Logs writes. |
| 4 | 55 `LambdaNoVpc` | WARN | Low | `unghost-npi-forwarder` | No action needed unless the function must reach private resources. If it does, put it in private subnets with a NAT gateway or VPC endpoints. |
| 5 | 60 `LambdaTracingDisabled` | WARN | Low | `unghost-npi-forwarder` | Set `TracingConfig.Mode` to `Active` and add `xray:PutTraceSegments`/`PutTelemetryRecords` to the role. |
| 6 | 161 `CloudWatchLogNoCmk` | WARN | Low | `/aws/lambda/unghost-npi-forwarder` | Associate a customer-managed KMS key with the log group, with a key policy that allows `logs.us-east-1.amazonaws.com`. |
**Why finding 1 matters:** anyone who knows the URL can invoke the function, because `AuthType` is `NONE`. Some things limit the damage:
- CORS allows only `POST` from one GitHub Pages origin. That only restricts browsers, not scripts or curl.
- Reserved concurrency is capped at 2, which limits cost and how hard the function can be hit.
The resource policy grants `Principal:"*"` but only with the standard function-URL conditions (`lambda:InvokedViaFunctionUrl`, `FunctionUrlAuthType=NONE`). As the catalog defines check 53 (`LambdaPublicAccess`), that passes, but it is the same exposure as finding 1.
**Checks that passed:**
- **Runtime (54):** python3.12 on arm64, which is supported.
- **Environment secrets (56):** the function has no environment variables.
- **Reserved concurrency (57):** set to 2.
- **Role permissions (3):** there are no managed policies and no wildcard actions. The only policy is one inline policy, `write-own-logs-only`, which allows `logs:CreateLogStream` and `logs:PutLogEvents` on this log group only.
- **Trust policy:** limited to `lambda.amazonaws.com`, with an `aws:SourceAccount = <account>` condition.
- **Session length:** `MaxSessionDuration` is 1 hour.
- **Log retention (160):** retention is set, at 1 day.
**Notes:**
- The role has no `RoleLastUsed` date. It was created on 2026-12-03, so it is well under the 180-day unused-role threshold and check 4 does not apply yet. It does suggest the function has not been invoked, or IAM has not recorded it yet.
- One-day log retention passes check 160 but leaves almost nothing for incident review. 7 to 30 days would be a safer minimum if that suits the data.
**Not run, because they fall outside the scope you set:** account-wide checks, such as the credential report, root MFA, password policy, root-usage and unauthorized-API alarms (162/163), Trusted Advisor, GuardDuty, CloudTrail and Access Analyzer.
```

## What was done with each finding

| Finding | Action | Why |
|---|---|---|
| 58 `LambdaFunctionUrlNoAuth`, FAIL | Kept, recorded | The page is static on GitHub Pages and calls the function from the visitor's browser, so there is no identity to sign with. This is the What Haunts This House pattern the task named. The exposure is bounded: the function does one fixed GET to one host, stores nothing, refuses any body that is not one valid NPI, rate limits per client and per instance, and reserved concurrency 2 caps it at 120 NPPES requests a minute. |
| 59 `LambdaNoCodeSigning`, WARN | Recorded | One standard-library file deployed by the owner. A Signer profile adds a service and a cost the hackathon budget does not cover. |
| 3 `missingPermissionsBoundaries`, WARN | Recorded | The role's only actions are two log writes on its own log group and two X-Ray writes; a boundary would repeat them. |
| 55 `LambdaNoVpc`, WARN | Kept | `.kiro/steering/aws.md`: "No NAT gateways; Lambdas that need the internet run outside a VPC." The function must reach NPPES. |
| 60 `LambdaTracingDisabled`, WARN | Fixed | `.kiro/steering/aws.md` asks for X-Ray on every Lambda. The template now sets `Tracing: Active` and allows `xray:PutTraceSegments` and `xray:PutTelemetryRecords`, which take no resource ARN; redeployed; `test_npi_forwarder_template.py` checks both. |
| 161 `CloudWatchLogNoCmk`, WARN | Recorded | The log lines hold only counts (data class internal) and are kept 1 day. A customer-managed KMS key costs 1 US dollar a month. |