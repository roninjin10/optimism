/// <reference path="../smithers.d.ts" />
import { Smithers as S } from "@smthrs/targets"
import { Package as cannon } from "../cannon/PACKAGE.js"
import { Package as contracts } from "../packages/contracts-bedrock/PACKAGE.js"
import { Package as opCore } from "../op-core/PACKAGE.js"
import { Package as rust } from "../rust/PACKAGE.js"

const srcs = S.Filegroup({
  srcs: S.glob(["**"]),
})

// The e2e suite spins an in-process devnet, so its real dependencies cross
// every language in the repo: compiled bedrock contracts, the superchain
// bundle, and (for proofs) the cannon VM plus the kona prestate. Upstream
// these are "run these justfile recipes first" conventions; here they are
// data edges, so `smithers //op-e2e:test` builds exactly what the run
// needs and nothing else.
const test = S.Go.Test({
  pkgs: ["./..."],
  runner: "gotestsum",
  timeout: "60m",
  parallel: "cpus",
  data: [srcs, contracts.buildSource, opCore.superchainBundle],
})

// Fault-proof packages run again with the real VM: the cannon binary and
// the reproducible kona prestate are inputs, so a VM or prestate change
// re-runs exactly these tests.
const faultProofs = S.Go.Test({
  pkgs: ["./faultproofs/..."],
  runner: "gotestsum",
  timeout: "60m",
  env: { OP_E2E_CANNON_ENABLED: "true" },
  data: [srcs, contracts.buildSource, opCore.superchainBundle, cannon.binary, rust.konaPrestate],
})

export const Package = S.Package({
  targets: { faultProofs, srcs, test },
})
