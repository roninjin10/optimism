/// <reference path="../../smithers.d.ts" />
import { Smithers as S } from "@smthrs/targets"
import { Package as opCore } from "../../op-core/PACKAGE.js"

const foundryConfig = S.file("foundry.toml")

const srcs = S.Filegroup({
  srcs: S.glob(["src/**", "interfaces/**", "lib/**"]),
})

const testSrcs = S.Filegroup({
  srcs: S.glob(["test/**"]),
})

const scripts = S.Filegroup({
  srcs: S.glob(["scripts/**", "!scripts/go-ffi/go-ffi"]),
})

// Contract tests shell out to a Go helper via forge's ffi cheatcode. The
// helper links op-core/superchain, so its go:embed bundle is a declared
// input; this is the repo's sharpest cross-language edge and upstream it is
// a "cd ../.. && just build-superchain-go" convention.
const goFfi = S.Go.Binary({
  pkg: "./scripts/go-ffi",
  out: "scripts/go-ffi/go-ffi",
  data: [scripts, opCore.superchainBundle],
})

// S.Foundry.Build compiles with the toolchain's forge under the named
// profile from foundry.toml. skip narrows the compile graph the way the
// justfile's --skip flags do; the script-graph pre-warm the justfile
// documents becomes ordinary caching, because the scripts compile is its
// own keyed target.
const buildSource = S.Foundry.Build({
  profile: "default",
  skip: ["test/**", "scripts/**"],
  data: [srcs, foundryConfig],
  outDirs: ["forge-artifacts"],
})

const build = S.Foundry.Build({
  profile: "default",
  data: [srcs, testSrcs, scripts, foundryConfig],
  outDirs: ["forge-artifacts"],
})

const buildDev = S.Foundry.Build({
  profile: "lite",
  data: [srcs, testSrcs, scripts, foundryConfig],
  outDirs: ["forge-artifacts"],
})

// ffi declares the binaries forge tests may exec: the sandbox materializes
// them and everything else is denied, which turns the ffi cheatcode from
// an escape hatch into a declared dependency edge.
const test = S.Foundry.Test({
  profile: "default",
  ffi: [goFfi],
  data: [srcs, testSrcs, foundryConfig, opCore.superchainBundle],
})

const testDev = S.Foundry.Test({
  profile: "lite",
  ffi: [goFfi],
  data: [srcs, testSrcs, foundryConfig, opCore.superchainBundle],
})

// ABI and storage-layout snapshots plus semver-lock.json are committed
// codegen over the compiled artifacts: check mode fails on drift, --write
// refreshes. Together they make "you changed a contract's surface without
// bumping it" a build failure rather than review vigilance.
const snapshots = S.Generate({
  bin: S.Go.bin,
  args: ["run", "./scripts/autogen/generate-snapshots", "."],
  data: [buildSource, scripts],
  changes: ["snapshots/abi/**", "snapshots/storageLayout/**"],
})

const semverLock = S.Generate({
  bin: S.Go.bin,
  args: ["run", "scripts/autogen/generate-semver-lock/main.go"],
  data: [buildSource, scripts],
  changes: ["snapshots/semver-lock.json"],
})

// Kontrol formal verification: the summary deployment is a cached build,
// the proof run is a long dedicated test. Hours-long, so it is invoked
// directly or by its CI job, never pulled in by a suite.
const kontrolSummary = S.Shell.Build({
  script: S.file("test/kontrol/scripts/make-summary-deployment.sh"),
  data: [srcs, testSrcs, goFfi, buildSource],
  outDirs: ["test/kontrol/proofs/utils"],
})

const testKontrol = S.Shell.Test({
  script: S.file("test/kontrol/scripts/run-kontrol.sh"),
  args: ["script"],
  data: [srcs, testSrcs, build, kontrolSummary],
  timeout: "6h",
})

// forge fmt in write mode, mirroring the justfile's lint-fix-no-fail
// pre-build hook as an explicit Diff target instead.
const format = S.Foundry.Fmt({
  data: [srcs, testSrcs, scripts, foundryConfig],
  changes: ["src/**", "test/**", "scripts/**"],
})

// Agentic lint over the contract diff: the judgment half of an audit
// (auth and asset-flow changes vs semver, storage-layout discipline, test
// coverage of new external functions) that no static check expresses.
// Report-only; the semver and snapshot Generates enforce the mechanical
// half.
const auditSurface = S.Agent.Lint({
  agent: S.Agent.Codex("luna"),
  prompt: S.file("workflows/audit-surface.md"),
  data: [S.gitDiff({ paths: ["packages/contracts-bedrock/src/**"] }), snapshots, semverLock],
})

const image = S.Docker.Bake({
  config: S.file("//docker-bake.hcl"),
  target: "contracts-bedrock",
  data: [srcs, scripts],
})

export const Package = S.Package({
  targets: {
    auditSurface,
    build,
    buildDev,
    buildSource,
    format,
    goFfi,
    image,
    kontrolSummary,
    semverLock,
    snapshots,
    srcs,
    test,
    testDev,
    testKontrol,
  },
})
