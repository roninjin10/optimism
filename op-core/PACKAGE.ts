/// <reference path="../smithers.d.ts" />
import { Smithers as S } from "@smthrs/targets"

const srcs = S.Filegroup({
  srcs: S.glob(["**"]),
})

// The superchain-registry submodule is the single canonical registry pin.
// S.Git.Submodule is a content-addressed input keyed on the gitlink commit:
// targets that depend on it materialize the checkout (shallow, forced) and
// re-run only when the pin moves. This replaces the justfile's
// update-superchain-registry-submodule recipe.
const registry = S.Git.Submodule({ path: "//superchain-registry" })

// The Go build embeds superchain/superchain-configs.zip via go:embed. The
// zip is gitignored and built from the submodule; only its .sha256 is
// committed. The Build produces the zip as a cached artifact, so every Go
// build and test that links op-core/superchain depends on this target
// instead of a "run this script first" convention.
const superchainBundle = S.Shell.Build({
  script: S.file("superchain/sync-superchain.sh"),
  data: [registry, srcs],
  outFiles: ["superchain/superchain-configs.zip"],
})

// The committed hash pins the bundle: check mode rebuilds and fails on
// drift against superchain-configs.zip.sha256, --write refreshes it. This
// is the justfile's sync-superchain-go split into Generate semantics, so a
// registry bump that changes the artifact cannot land without the hash.
const superchainHash = S.Generate({
  script: S.file("superchain/sync-superchain.sh"),
  env: { OP_CORE_SYNC_SUPERCHAIN: "1" },
  data: [registry, superchainBundle],
  changes: ["superchain/superchain-configs.zip.sha256"],
})

export const Package = S.Package({
  targets: { registry, srcs, superchainBundle, superchainHash },
})
