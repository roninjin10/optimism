# Audit-surface lint

Scope: the diff only, for contracts under src/.

These contracts hold user funds and are governed by audits. For each
contract the diff touches, judge what a static tool cannot:

- Does the change alter authorization, upgrade paths, or asset flows? If
  so, it must be reflected in the contract's semver (major for breaking
  storage or auth changes) and called out in the PR description.
- Does a storage layout change match the regenerated storage snapshot, and
  is it append-only unless the contract is explicitly being migrated?
- Are new external or public functions covered by tests under test/ with
  at least one failure-path assertion?
- Do natspec comments on changed functions still describe the actual
  behavior?

Report findings with file, line, and severity. Do not edit code; this
lint is report-only.
