# 0001: How S3 conditional writes are tested

Status: accepted, Nov 8, 2026. Spec 01, task 2.2.

## Question

Spec 01 relies on two S3 conditional writes: `PutObject` with `If-None-Match: *` (write-once objects: raw archives, index bodies, evidence slots) and `PutObject` with `If-Match: <etag>` (compare-and-swap of the manifest and the evidence head hint). Does the pinned test double, moto, honor them? If it does not, S3 conditional-write tests would have to run against the dev account.

## What was checked

A throwaway probe script (not kept; the results are in the table below, and the permanent version of the same checks is the S3 half of `services/pipeline/tests/test_blobstore_contract.py`) ran against moto 5.2.5 with boto3 and botocore 1.43.126, once on a plain bucket and once on a bucket with versioning enabled, which is how the real buckets are configured.

| Step | Result in moto 5.2.5 (both bucket kinds) |
|---|---|
| botocore `PutObject` input has `IfNoneMatch` and `IfMatch` | yes |
| create a new key with `IfNoneMatch="*"` | succeeds |
| create the same key again with `IfNoneMatch="*"` | HTTP 412, code `PreconditionFailed` |
| `IfMatch` with a wrong ETag | HTTP 412, code `PreconditionFailed` |
| `IfMatch` with the current ETag | succeeds, returns a new ETag |
| `IfMatch` with the ETag from before that replace | HTTP 412, code `PreconditionFailed` |
| `IfMatch` on a key that does not exist | HTTP 404, code `NoSuchKey` |
| `get_object` ETag equals `head_object` ETag; body is the last successful write | yes |

The source agrees: `moto/s3/responses.py` reads both headers on `PutObject` and raises `PreconditionFailed`.

## What moto cannot show

1. Concurrency. moto handles one request at a time in one process. Real S3 can answer 409 `ConditionalRequestConflict` when two conditional writes to the same key overlap. The AWS documentation describes this; moto never produces it.
2. ETag derivation. moto's ETags are the MD5 of the body. With SSE-KMS (our buckets, per `aws.md`) the real ETag is not an MD5 of the data. The store must therefore treat ETags as opaque, which the contract test enforces for both stores.
3. Anything about IAM or bucket policy, including the policy that denies `PutObject` without `If-None-Match` on the write-once prefixes (task 17.1 covers its shape with CDK assertions).

## Decision

1. Run the S3BlobStore conditional-write tests against moto. They are the same state-machine contract test that runs against LocalBlobStore, so both stores are held to one definition of the behavior. No dev account is needed to develop or to run CI.
2. `S3BlobStore` maps all of these to `PreconditionFailed`: HTTP 412 `PreconditionFailed`, HTTP 409 `ConditionalRequestConflict`, and HTTP 404 `NoSuchKey` when the call used `IfMatch`. The 409 mapping is tested with a stubbed botocore response (it checks our mapping, not S3's behavior).
3. The two behaviors moto cannot show are covered by a small set of tests marked `integration`, which need a real bucket (`UNGHOST_TEST_BUCKET` and AWS credentials) and are skipped without them. They run once in task 17.3, after the user approves the dev deployment: two overlapping `If-None-Match: *` writes yield one success and one 412 or 409, and `If-Match` works with the ETag S3 returns for an SSE-KMS object.
4. Until task 17.3 has run, the claim that S3 itself behaves as the contract says is unverified by us. The design relies on documented S3 behavior (conditional writes), and this record states that the evidence is moto plus documentation.

## Consequences

- Unit and property tests never need AWS. CI runs the moto contract test on every push.
- If moto is upgraded and starts failing the contract test, the failure is a moto change, not a spec change; read the moto release notes first.
