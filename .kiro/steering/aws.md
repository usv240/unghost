---
inclusion: always
---

# AWS: Unghost

## Infrastructure as code only

- Every resource is defined in CDK (TypeScript) under `infra/`. No console changes, no CLI-created resources, no click-ops "just to test". If something was changed by hand, write it into CDK and redeploy before doing anything else.
- `cdk synth` with CDK Nag runs in CI. Suppressions need a reason string in code.
- `cdk deploy` to a clean account must reproduce everything; `docs/RUNBOOK.md` says how.
- CI reaches AWS through GitHub OIDC. No long-lived access keys anywhere.

## Region

- Primary: `us-west-2` (Oregon), required for Connect speech-to-speech with Nova 2 Sonic.
- Cold standby: `us-east-1` for static hosting and read-only data only.

## Allowed services

CloudFront, WAF, Amplify Hosting, S3, API Gateway (REST), Lambda (Python 3.12, Node 20), Step Functions (Standard; Distributed Map for bulk files), EventBridge Scheduler, SQS with dead-letter queues, SNS, DynamoDB (on-demand, point-in-time recovery on), Athena, Glue Data Catalog (tables for Athena only, no Glue jobs), Bedrock (Claude, Nova 2 Sonic, Nova Pro), Bedrock Guardrails, Amazon Location Service, Amazon Connect, Cognito, Secrets Manager, KMS, IAM, CloudWatch (logs, metrics, dashboards, alarms, Synthetics), X-Ray, Budgets, Cost Explorer, ECR and Fargate (Twilio bridge fallback and remote Crew only).

Anything else needs a decision record in `docs/decisions/` before it appears in CDK.

## Cost ceilings

- Whole project: under 150 USD for the hackathon. Budgets with alarms at 50, 80 and 100 percent to SNS and email.
- Every feature that calls Bedrock declares a daily token cap in its spec design and enforces it at runtime. No cap, no ship.
- Voice minutes have a daily cap declared in spec 07 and enforced before dialling.
- Presets and report cards are served statically from S3 through CloudFront so judge traffic has no variable cost.
- Prefer Lambda and on-demand services over anything billed per hour. No NAT gateways; Lambdas that need the internet run outside a VPC.

## Tagging

Every taggable resource carries these tags, applied once at the CDK app level:

| Key | Values |
|---|---|
| `project` | `unghost` |
| `env` | `dev`, `preview-<pr>`, `prod` |
| `component` | `web`, `api`, `pipeline`, `mcp`, `calls`, `letters`, `eval`, `shared` |
| `spec` | the owning spec number, for example `01` |
| `data-class` | `public`, `internal`, `sensitive` (S3 buckets, DynamoDB tables, queues) |

## Defaults for every resource

- S3: block public access on, SSE-KMS, versioning on, TLS-only bucket policy, lifecycle rules declared. Public content reaches users only through CloudFront with origin access control.
- DynamoDB: on-demand, PITR on, SSE with KMS, deletion protection in `prod`.
- Lambda: one IAM role per function, no wildcard actions in `prod`, reserved concurrency set, timeouts set explicitly, structured JSON logs, X-Ray on, log retention 30 days.
- SQS: a DLQ on every queue, an alarm when a DLQ is not empty.
- Step Functions: retries with backoff on every task that calls outside AWS, a catch that writes the failure as data.
- Removal policy `RETAIN` for anything holding data in `prod`.

## Observability

Every new component adds its metrics to the CloudWatch dashboard and its failure alarm to SNS in the same pull request. Alarm names follow `unghost-<env>-<component>-<condition>`.
