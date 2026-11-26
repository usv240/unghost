"""Check_Coordinator: one ghost check, end to end (02:2 to 02:11).

Loads the Deactivation File first, outside the budget (02:11.4), then takes the check time and owns the 30 second
budget, calls the components in order, stores the normalized listing and the result, and
appends every evidence line of the check: `deactivation-file` for a Deactivation File stored for the first
time, `nppes-response` for each NPPES body stored for the first time, `ghost-check` for the result. A check
that appended ends with `publish_anchor()`; a failed publish is `anchor_error` in the run record and in the
last log line, never a failed check. Nothing outside the listing schema is stored or logged.
"""

from __future__ import annotations

import random
from collections.abc import Callable
from dataclasses import asdict, dataclass

from unghost.check.address import ABBREVIATIONS
from unghost.check.deactivation import DeactivationRejected, load_deactivation
from unghost.check.listing import Field, normalize_listing, npi_note, npi_typing_note
from unghost.check.names import CREDENTIAL_WORDS
from unghost.check.nppes import Budget, LookupOutcome, NppesClient
from unghost.check.replay import ReplayInfo, replay_note
from unghost.check.resolve import resolve
from unghost.check.score import SCORER_VERSION, score
from unghost.check.signals import (
    accepting_reason,
    address_reason,
    licence_reason,
    many_addresses_reason,
    name_reason,
    phone_reason,
    registry_reasons,
    specialty_reason,
    stale_reason,
    unresolved_reasons,
)
from unghost.common.clock import Clock, format_utc
from unghost.common.hashing import canonical, sha256_hex
from unghost.common.jsonlog import JsonLogger
from unghost.common.storage import BlobStore, PreconditionFailed
from unghost.evidence.writer import EvidenceWriter

BUDGET_S = 30.0
CREDENTIALS_VERSION = sha256_hex("\n".join(sorted(CREDENTIAL_WORDS)).encode("utf-8"))[:12]
ADDRESS_VERSION = sha256_hex("\n".join(f"{k},{v}" for k, v in sorted(ABBREVIATIONS.items())).encode("utf-8"))[:12]


@dataclass(frozen=True)
class CheckOutcome:
    result: dict
    result_key: str
    run: dict


def _put(store: BlobStore, key: str, data: bytes) -> None:
    try:
        store.put_if_absent(key, data)
    except PreconditionFailed:
        if store.get(key)[0] != data:
            raise


def _listing_json(listing) -> dict:
    fields = {name: asdict(getattr(listing, name)) for name in ("name", "specialty", "address", "phone", "state", "npi", "last_updated_on", "accepting")}
    return {**fields, "address_key": listing.address_key, "phone_digits": listing.phone_digits}


def run_check(raw_listing: dict, *, store: BlobStore, transport: object, clock: Clock, taxonomy,
              deactivation: bytes | None = None, deactivation_url: str | None = None, rng: Callable[[], float] | None = None,
              log_sink: Callable[[str], None] | None = None, budget_s: float = BUDGET_S,
              evidence_clock: Clock | None = None, replay: ReplayInfo | None = None) -> CheckOutcome:
    # Replay mode (02:13.7, design "Two clocks"): `clock` gives the check time (as_of) and the measured monotonic
    # time; evidence lines, anchors and log lines take the wall clock. Live checks pass neither, so one clock.
    evidence_clock = evidence_clock or clock
    writer = EvidenceWriter(store, evidence_clock)
    seqs: list[int] = []

    # Preparation, outside the budget (02:11.4, design "Order of a check"): a first load of a real file builds an
    # index of about 360,000 rows, which alone can take longer than the whole budget.
    loaded = None
    deactivation_error = None
    load_ms = None
    if deactivation is not None:
        load_start = clock.monotonic()
        try:
            loaded = load_deactivation(store, deactivation, url=deactivation_url or "file:deactivation.zip",
                                       fetched_at=format_utc(clock.now()))
        except DeactivationRejected as exc:
            deactivation_error = str(exc)
        load_ms = int((clock.monotonic() - load_start) * 1000)
        if loaded is not None and loaded.new:
            seqs.append(writer.append("deactivation-file", loaded.raw_key, loaded.version["sha256"])["seq"])

    budget = Budget(clock, budget_s)
    checked_at = format_utc(clock.now())
    listing = normalize_listing(raw_listing if isinstance(raw_listing, dict) else {})
    listing_doc = _listing_json(listing)
    check_id = sha256_hex(canonical({"listing": listing_doc, "checked_at": checked_at}))[:16]
    log = JsonLogger("ghost_check", run_id=check_id, clock=evidence_clock, sink=log_sink)

    listing_bytes = canonical(listing_doc)
    listing_key = f"checks/{check_id}/listing.json"
    _put(store, listing_key, listing_bytes)
    listing_ref = {"key": listing_key, "sha256": sha256_hex(listing_bytes), "locator": None}

    if replay is None:
        client = NppesClient(store, transport, clock, budget, rng=rng or random.random)
    else:  # a replayed request reaches no host: no spacing (02:13.6) and no stored reply reused (02:13.5)
        client = NppesClient(store, transport, clock, budget, rng=rng or random.random, min_interval_s=0.0, reuse_stored=False)
    check_date = clock.now().date()
    claims = taxonomy.claims_mental_health(listing.specialty.value)
    resolution = None
    npi_field = listing.npi
    npi_source = "listed" if listing.npi.raw is not None else "none"
    notes: list[str] = []
    if listing.npi.value is not None:
        lookup = client.lookup(listing.npi.value)
    else:
        # No usable NPI: absent, malformed or failing the check digit. A failing one is most likely mistyped, so it
        # is never sent and the listing is searched by name (02:1.3, design revision 3). Notes add no points.
        note = npi_note(listing.npi)
        if note:
            notes.append(note)
        resolution = resolve(listing, client, claims_mental_health=claims, code_class=taxonomy.code_class if taxonomy.classes else None)
        if resolution.status == "resolved":
            npi_source = "resolved"
            npi_field = Field(None, resolution.npi, None)
            lookup = LookupOutcome("active", resolution.record, resolution.ref, None, None)
            if listing.npi.reason == "NPI_CHECK_DIGIT":
                typing = npi_typing_note(" ".join(str(listing.npi.raw).split()), resolution.npi)
                if typing:
                    notes.append(typing)
        else:
            lookup = None

    if lookup is None:
        why = {"ambiguous": f"The name matches {resolution.total} NPPES records, so no NPI was chosen.",
               "none": "No active NPPES record matches the name, state and specialty.",
               "too_broad": "The name is too common to resolve within the query limits.",
               "failed": f"The NPPES search failed ({resolution.error_class}).",
               "no_name": "The listing has no usable NPI and no name and state to search by."}[resolution.status]
        reasons = unresolved_reasons(listing, listing_ref, why, check_date)
    else:
        deactivated, missing = registry_reasons(npi_field, lookup, loaded, listing_ref)
        record, ref = lookup.record, lookup.ref
        reasons = [
            deactivated,
            missing,
            specialty_reason(listing, record, ref, taxonomy),
            licence_reason(),
            address_reason(listing, record, ref),
            phone_reason(listing, record, ref),
            stale_reason(listing, check_date, listing_ref),
            many_addresses_reason(),
            accepting_reason(listing, record, ref, check_date),
            name_reason(listing, record, ref),
        ]
    value, label = score(reasons)

    for body_ref in client.new_bodies:
        seqs.append(writer.append("nppes-response", body_ref["key"], body_ref["sha256"])["seq"])

    if replay is not None:
        notes.append(replay_note(replay.as_of))  # the last entry of notes (02:13.8)

    versions = list(client.versions) + ([loaded.version] if loaded else [])
    result = {
        "check_id": check_id,
        "checked_at": checked_at,
        "listing": listing_doc,
        "npi": npi_field.value,
        "npi_source": npi_source,
        "resolution": None if resolution is None else {
            "status": resolution.status, "total": resolution.total, "candidates": resolution.candidates, "queries": resolution.queries},
        "score": value,
        "label": label,
        "reasons": reasons,
        "source_versions": versions,
        "deactivation": None if loaded is None else {"rows": loaded.index.row_count, "cumulative": loaded.index.cumulative,
                                                     "age_days": loaded.index.age_days(check_date)},
        "deactivation_error": deactivation_error,
        "versions": {"scorer": SCORER_VERSION, "classes": taxonomy.classes_version, "synonyms": taxonomy.synonyms_version,
                     "credentials": CREDENTIALS_VERSION, "address_abbreviations": ADDRESS_VERSION},
        "budget_exhausted": budget.exhausted,
        "notes": notes,
    }
    if replay is not None:
        result["replay"] = {"recorded": True, "manifest_sha256": replay.manifest_sha256, "as_of": replay.as_of}
    result_bytes = canonical(result)
    result_sha = sha256_hex(result_bytes)
    result_key = f"checks/{check_id}/result-{result_sha[:12]}.json"
    _put(store, result_key, result_bytes)
    seqs.append(writer.append("ghost-check", result_key, result_sha)["seq"])

    anchor, anchor_error = None, None
    try:
        anchor = writer.publish_anchor()
    except Exception as exc:  # noqa: BLE001 - a failed anchor never fails the check; it is reported
        anchor_error = f"{type(exc).__name__}: {exc}"
    run = {"check_id": check_id, "result_key": result_key, "evidence_seqs": seqs,
           "anchor_seq": None if anchor is None else anchor["seq"], "anchor_error": anchor_error,
           "deactivation_load_ms": load_ms, "deactivation_index_built": loaded is not None and loaded.index_built}
    run_key = f"checks/{check_id}/run.json"
    try:
        store.put_if_absent(run_key, canonical(run))
    except PreconditionFailed:
        store.put_if_match(run_key, canonical(run), store.get(run_key)[1])
    log.info("check_finished", label=label, score=value, reasons_fired=sum(1 for r in reasons if r["status"] == "fired"),
             budget_exhausted=budget.exhausted, anchor_error=anchor_error)
    return CheckOutcome(result, result_key, run)
