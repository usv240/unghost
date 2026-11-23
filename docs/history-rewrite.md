# Commit history rewrite

On Nov 22, 2026, the `Co-Authored-By` trailers were removed from every commit message. No file in any commit changed, but every commit after the first one without such a trailer got a new hash.

Later on Nov 22, 2026, commit messages were reworded a second time: tool credits in the check notes (who ran a check, who found a fix) were dropped, and the facts in those notes were kept. No file in any commit changed. The "Now" column gives the current hash.

Files written before that date, including `.kiro/EVIDENCE.md` (append-only, so never edited), `docs/status.md`, `.kiro/README.md` and the spec task notes, cite the old hashes. This table maps each old hash to its new one.

| Old | After the trailer rewrite | Now | Commit |
|---|---|---|---|
| 0a91fac | 48bd364 | 48bd364 | feat(01): task 5, 5.1, 5.2, 6, 6.1, 6.2, 7, 7.1, 7.2, 7.3 Worksheet reading and cell typing |
| 1cc68bb | 75dd718 | 75dd718 | docs(02): ghost-check requirements, first draft |
| 1ccd9b2 | d960b0a | d960b0a | docs(02): requirements revision 3, design revision 2; spec 01 revision 7 |
| 2109e3f | 0b970c3 | 0a4308b | docs: status at pause after spec 02 |
| 2380636 | 985d718 | 985d718 | feat(01): task 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7 Fixture_Script: redacted MR-PUF fixtures for... |
| 2752a85 | f4bd0a0 | f4bd0a0 | chore(kiro): load design-system steering only for web and content files |
| 2d14828 | 47aa313 | 7e04641 | docs(02): task 8 live check of one real listing |
| 418798e | d2ce820 | d2ce820 | chore(kiro): task_commit.py takes --help and --dry-run instead of committing |
| 425b358 | cec0805 | cec0805 | chore(kiro): keep hook state outside .kiro so no part of .kiro is ignored |
| 590d6c6 | 77e82ab | 294c011 | feat(02): task 7.3 NPI check digit falls back to name resolution |
| 5ef70e9 | a00a6be | a00a6be | feat(01): task 2, 2.1, 2.2, 2.3, 3, 3.1, 3.2, 3.3, 4, 4.1, 4.2 Storage, canonical hashing and log... |
| 5ffa5af | 74b6753 | bde3338 | chore(hooks): trace each hook run to .cache/kiro-hooks/trace.log |
| 65c4338 | 7c2f6a0 | 8b3b02b | docs(02): requirements revision 4, design revision 3, task 7.3 and task 8 |
| 7c5a5c7 | dfbe953 | dfbe953 | fix(01): P1.57 differential oracle; spec 01 revision 6 |
| 7ea0098 | 3778185 | 3778185 | feat(01): task 3, 3.4, 8, 9, 9.1, 9.2 Evidence_Writer |
| 84c8bee | 691d882 | 691d882 | chore: Kiro steering, spec 01, hooks, agents and tooling |
| 886a422 | 9399128 | aeb507d | feat(02): task 9 fixes from the live check |
| a8552ff | 8cf7263 | 8cf7263 | docs(02): ghost-check requirements revision 2, design and tasks |
| b66109c | 3347a0a | d1d0e50 | docs(02): requirements revision 6, task 10 checkpoint |
| d997b00 | 179f985 | 179f985 | feat(02): tasks 1 to 7, ghost check of one listing |
| e4f3cb6 | 5d0e072 | 6a6b87e | feat(02): task 10 Checkpoint and traceability |
| e803036 | 11ff1c8 | c7252e0 | docs(02): task 10 slow suite writes its own JUnit report |
| e8c7686 | 1a0cdc9 | 1a0cdc9 | fix(01): P1.58 redaction keeps a no-domain row; spec 01 revision 5 |
| eb9d584 | 98cd6a5 | 120546c | test(02): 02:11.3 timing test counts the check itself; ruff pinned |
| (none) | 555f2b7 | f324d09 | docs: map old commit hashes to new after the trailer rewrite |
