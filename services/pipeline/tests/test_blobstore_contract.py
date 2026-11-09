"""Store contract tests: LocalBlobStore (and, from task 2.3, S3BlobStore) behave like a dict
with write-once and compare-and-swap writes.

These support P1.1, P1.22 and P1.45, which rely on the store contract. ETags are opaque: the
model never assumes how a store derives them, only that get() returns the ETag that the last
successful write returned.
"""

from __future__ import annotations

import os
import tempfile
import uuid

import boto3
import botocore.config
import pytest
from botocore.exceptions import ClientError
from botocore.stub import Stubber
from hypothesis import settings
from hypothesis import strategies as st
from hypothesis.stateful import RuleBasedStateMachine, invariant, rule
from moto import mock_aws

from unghost.common.storage import (
    InvalidKey,
    LocalBlobStore,
    NoSuchKey,
    PreconditionFailed,
    S3BlobStore,
    validate_key,
)

KEYS = ["manifest.json", "evidence/head.json", "evidence/chain/000000000000.json", "raw/index/ab/cd.json", "sources/puf/plan_year=2026/x.parquet"]
values = st.binary(max_size=64)


# --- state machine, shared by every store ------------------------------------------------


def make_machine(open_store):
    class StoreMachine(RuleBasedStateMachine):
        def __init__(self):
            super().__init__()
            self.cleanup = []
            self.store = open_store(self.cleanup)
            self.model: dict[str, bytes] = {}
            self.etag: dict[str, str] = {}
            self.old_etags: dict[str, list[str]] = {}

        def teardown(self):
            for fn in reversed(self.cleanup):
                fn()

        def remember(self, key, new_etag):
            if key in self.etag and self.etag[key] != new_etag:
                self.old_etags.setdefault(key, []).append(self.etag[key])
            self.etag[key] = new_etag

        @rule(key=st.sampled_from(KEYS), data=values)
        def put_if_absent(self, key, data):
            if key in self.model:
                with pytest.raises(PreconditionFailed):
                    self.store.put_if_absent(key, data)
            else:
                self.model[key] = data
                self.remember(key, self.store.put_if_absent(key, data))

        @rule(key=st.sampled_from(KEYS), data=values, which=st.sampled_from(["current", "stale", "none", "bogus"]))
        def put_if_match(self, key, data, which):
            present = key in self.model
            if which == "current":
                etag, should_win = self.etag.get(key, "no-such-etag"), present
            elif which == "stale":
                stale = [e for e in self.old_etags.get(key, []) if e != self.etag.get(key)]
                if not stale:
                    return
                etag, should_win = stale[-1], False
            elif which == "none":
                etag, should_win = None, not present
            else:
                etag, should_win = "bogus-etag-that-never-existed", False
            if should_win:
                self.model[key] = data
                self.remember(key, self.store.put_if_match(key, data, etag))
            else:
                with pytest.raises(PreconditionFailed):
                    self.store.put_if_match(key, data, etag)

        @rule(key=st.sampled_from(KEYS))
        def get(self, key):
            if key in self.model:
                data, etag = self.store.get(key)
                assert data == self.model[key] and etag == self.etag[key]
            else:
                with pytest.raises(NoSuchKey):
                    self.store.get(key)

        @rule(key=st.sampled_from(KEYS))
        def exists(self, key):
            assert self.store.exists(key) == (key in self.model)

        @rule(prefix=st.sampled_from(["", "evidence/", "evidence/chain/", "raw/", "sources/puf/plan_year=2026/", "zzz", "manifest"]))
        def list_prefix(self, prefix):
            assert self.store.list(prefix) == sorted(k for k in self.model if k.startswith(prefix))

        @invariant()
        def everything_listed_is_modelled(self):
            assert self.store.list("") == sorted(self.model)

    return StoreMachine


def open_local(cleanup):
    tmp = tempfile.TemporaryDirectory()
    cleanup.append(tmp.cleanup)
    return LocalBlobStore(tmp.name)


TestLocalStoreMatchesModel = pytest.mark.slow(make_machine(open_local).TestCase)
TestLocalStoreMatchesModel.settings = settings(deadline=None)


# --- S3BlobStore against moto (docs/decisions/0001-s3-conditional-write-tests.md) -------------

BUCKET = "unghost-contract-test"


def open_s3(cleanup):
    """A fresh versioned bucket (own name) inside the mock started by the test class."""
    client = boto3.client("s3", region_name="us-west-2")
    bucket = f"unghost-contract-{uuid.uuid4().hex[:16]}"
    client.create_bucket(Bucket=bucket, CreateBucketConfiguration={"LocationConstraint": "us-west-2"})
    client.put_bucket_versioning(Bucket=bucket, VersioningConfiguration={"Status": "Enabled"})
    return S3BlobStore(bucket, client)


@pytest.mark.slow
class TestS3StoreMatchesModel(make_machine(open_s3).TestCase):
    """One mock for the whole class; each example gets its own bucket instead of a new mock."""

    settings = settings(deadline=None, max_examples=25)

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls._mock = mock_aws()
        cls._mock.start()

    @classmethod
    def tearDownClass(cls):
        cls._mock.stop()
        super().tearDownClass()


@pytest.fixture
def s3_store():
    with mock_aws():
        client = boto3.client("s3", region_name="us-west-2")
        client.create_bucket(Bucket=BUCKET, CreateBucketConfiguration={"LocationConstraint": "us-west-2"})
        yield S3BlobStore(BUCKET, client)


@pytest.mark.parametrize("key", ["", "/abs", "a/../b", "a\\b", "bad\x00key", "x" * 1025, "\ud800"])
def test_s3_store_refuses_the_same_unsafe_keys(s3_store, key):
    with pytest.raises(InvalidKey):
        s3_store.put_if_absent(key, b"x")


def test_s3_list_is_paginated_and_sorted(s3_store):
    """53 keys over pages of 7 take the same continuation path as 1,105 keys over pages of 1,000, in far fewer requests."""
    keys = [f"evidence/chain/{i:012d}.json" for i in range(53)]
    for key in keys:
        s3_store.client.put_object(Bucket=BUCKET, Key=key, Body=b"")
    s3_store.page_size = 7
    pages = []
    original = s3_store.client.list_objects_v2

    def counting(**kwargs):
        pages.append(kwargs.get("MaxKeys"))
        return original(**kwargs)

    s3_store.client.list_objects_v2 = counting
    assert s3_store.list("evidence/chain/") == keys
    assert len(pages) == 8 and set(pages) == {7}, "the store must ask for pages of its page size and follow every continuation"


def test_s3_default_page_size_is_the_s3_maximum():
    assert S3BlobStore("any-bucket", client=object()).page_size == 1000


@pytest.mark.parametrize("code,status,uses_if_match", [
    ("PreconditionFailed", 412, False),
    ("PreconditionFailed", 412, True),
    ("ConditionalRequestConflict", 409, False),
    ("ConditionalRequestConflict", 409, True),
    ("NoSuchKey", 404, True),
])
def test_s3_store_maps_conditional_failures_to_precondition_failed(code, status, uses_if_match):
    """Maps documented S3 error responses (moto cannot produce 409); checks our mapping, not S3."""
    client = boto3.client("s3", region_name="us-west-2", aws_access_key_id="x", aws_secret_access_key="y")
    store = S3BlobStore(BUCKET, client)
    with Stubber(client) as stub:
        stub.add_client_error("put_object", service_error_code=code, http_status_code=status)
        with pytest.raises(PreconditionFailed):
            store.put_if_match("k", b"v", '"etag"') if uses_if_match else store.put_if_absent("k", b"v")


@pytest.mark.parametrize("code,status", [("AccessDenied", 403), ("InternalError", 500), ("NoSuchBucket", 404), ("SlowDown", 503)])
def test_s3_store_does_not_hide_other_errors_as_precondition_failures(code, status):
    client = boto3.client("s3", region_name="us-west-2", aws_access_key_id="x", aws_secret_access_key="y",
                          config=botocore.config.Config(retries={"max_attempts": 0}))
    store = S3BlobStore(BUCKET, client)
    with Stubber(client) as stub:
        stub.add_client_error("put_object", service_error_code=code, http_status_code=status)
        with pytest.raises(ClientError):
            store.put_if_absent("k", b"v")


def test_s3_get_missing_key_is_no_such_key(s3_store):
    with pytest.raises(NoSuchKey):
        s3_store.get("nope")
    assert s3_store.exists("nope") is False


# --- integration: behaviors only real S3 can show (task 17.3) ------------------------------------

needs_bucket = pytest.mark.skipif(not os.environ.get("UNGHOST_TEST_BUCKET"), reason="UNGHOST_TEST_BUCKET is not set")


@pytest.mark.integration
@needs_bucket
def test_real_s3_overlapping_create_has_one_winner():
    import threading
    import uuid

    store = S3BlobStore(os.environ["UNGHOST_TEST_BUCKET"])
    key = f"contract-test/{uuid.uuid4().hex}"
    outcomes = []

    def attempt(i):
        try:
            store.put_if_absent(key, str(i).encode())
            outcomes.append("won")
        except PreconditionFailed:
            outcomes.append("lost")

    threads = [threading.Thread(target=attempt, args=(i,)) for i in range(8)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert outcomes.count("won") == 1 and outcomes.count("lost") == 7


@pytest.mark.integration
@needs_bucket
def test_real_s3_if_match_accepts_the_etag_s3_returned():
    import uuid

    store = S3BlobStore(os.environ["UNGHOST_TEST_BUCKET"])
    key = f"contract-test/{uuid.uuid4().hex}"
    first = store.put_if_absent(key, b"one")
    second = store.put_if_match(key, b"two", first)
    with pytest.raises(PreconditionFailed):
        store.put_if_match(key, b"three", first)
    assert store.get(key) == (b"two", second)


# --- LocalBlobStore specifics --------------------------------------------------------------


@pytest.fixture
def store(tmp_path):
    return LocalBlobStore(str(tmp_path))


@pytest.mark.parametrize("key", [
    "", "/abs", "trailing/", "a//b", "a/./b", "a/../b", "../outside", "a/..", "..", ".", "a\\b", "C:/x", "c:x",
    "a/con", "CON.txt", "a/nul.json", "a/COM1", "a/lpt9.x", "a/b.", "a/b ", "bad\x00key", "bad\nkey", "tab\tkey",
    "star*", "q?", "quote\"", "lt<", "gt>", "pipe|", ".unghost-tmp/x", "a/.unghost-tmp/b", "x" * 1025, "\ud800", "é" * 600,
])
def test_unsafe_keys_are_refused_and_touch_nothing(store, tmp_path, key):
    outside = tmp_path.parent / "must-not-exist.txt"
    with pytest.raises(InvalidKey):
        validate_key(key)
    with pytest.raises(InvalidKey):
        store.put_if_absent(key, b"x")
    with pytest.raises(InvalidKey):
        store.put_if_match(key, b"x", None)
    with pytest.raises(InvalidKey):
        store.get(key)
    assert not outside.exists()
    assert [p for p in tmp_path.rglob("*") if p.is_file()] == []


@pytest.mark.parametrize("key", [
    "manifest.json", "evidence/chain/000000000001.json", "sources/puf/plan_year=2026/version=ab12/puf.parquet",
    "raw/puf/2026/0e4defdf96866d41e9ddb76221ac726bb80dff95750754302271338548ec3dad.zip", "a-b_c.d/e", "é/ü.json",
])
def test_real_key_shapes_are_accepted(store, key):
    assert validate_key(key) == key
    store.put_if_absent(key, b"data")
    assert store.get(key)[0] == b"data"


def test_list_prefix_cannot_walk_outside_the_root(store):
    with pytest.raises(InvalidKey):
        store.list("../")
    with pytest.raises(InvalidKey):
        store.list("a/../../")


def test_put_if_absent_never_exposes_partial_data(store, tmp_path):
    """Objects appear whole: the temporary file lives outside the key space and is gone afterwards."""
    store.put_if_absent("evidence/chain/000000000000.json", b"x" * 100_000)
    assert store.list("") == ["evidence/chain/000000000000.json"]
    tmp_dir = tmp_path / ".unghost-tmp"
    assert not tmp_dir.exists() or list(tmp_dir.iterdir()) == []


def test_failed_conditional_write_leaves_no_temp_files(store, tmp_path):
    store.put_if_absent("k", b"1")
    with pytest.raises(PreconditionFailed):
        store.put_if_absent("k", b"2")
    with pytest.raises(PreconditionFailed):
        store.put_if_match("k", b"3", "wrong")
    assert store.get("k")[0] == b"1"
    tmp_dir = tmp_path / ".unghost-tmp"
    assert not tmp_dir.exists() or list(tmp_dir.iterdir()) == []


def test_object_and_prefix_conflict_is_an_error_not_a_crash(store):
    store.put_if_absent("a", b"1")
    with pytest.raises(InvalidKey):
        store.put_if_absent("a/b", b"2")
    store.put_if_absent("c/d", b"3")
    with pytest.raises(PreconditionFailed):
        store.put_if_absent("c", b"4")
    assert store.exists("c") is False


def test_list_is_sorted_by_utf8_bytes(store):
    for key in ["b", "a/z", "é", "a/b", "ab", "Z"]:
        store.put_if_absent(key, b"")
    assert store.list("") == sorted(["b", "a/z", "é", "a/b", "ab", "Z"], key=lambda k: k.encode("utf-8"))


def test_conditional_replace_is_atomic_for_readers(store):
    store.put_if_absent("m", b"old")
    etag = store.get("m")[1]
    new_etag = store.put_if_match("m", b"new", etag)
    assert store.get("m") == (b"new", new_etag)
    with pytest.raises(PreconditionFailed):
        store.put_if_match("m", b"newer", etag)
