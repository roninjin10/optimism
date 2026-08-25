/// <reference path="./smithers.d.ts" />
import { Smithers as S } from "@smthrs/targets"
import { Package as cannon } from "./cannon/PACKAGE.js"
import { Package as contracts } from "./packages/contracts-bedrock/PACKAGE.js"
import { Package as linter } from "./linter/PACKAGE.js"
import { Package as opBatcher } from "./op-batcher/PACKAGE.js"
import { Package as opChallenger } from "./op-challenger/PACKAGE.js"
import { Package as opCore } from "./op-core/PACKAGE.js"
import { Package as opDisputeMon } from "./op-dispute-mon/PACKAGE.js"
import { Package as opE2e } from "./op-e2e/PACKAGE.js"
import { Package as opNode } from "./op-node/PACKAGE.js"
import { Package as opProposer } from "./op-proposer/PACKAGE.js"
import { Package as opService } from "./op-service/PACKAGE.js"
import { Package as rust } from "./rust/PACKAGE.js"

// PACKAGE.ts files are discovered automatically: the CLI globs the tree and
// indexes each file's Package export under path-derived labels
// (//op-node:binary, //packages/contracts-bedrock:test, //:testGo). Only
// targets passed to S.Package are public; consts that stay out of the map
// are private to this file.
const goMod = S.file("//go.mod")
const goSum = S.file("//go.sum")

const goSrcs = S.Filegroup({
  srcs: S.glob(["op-*/**", "cannon/**", "ops/**", "!**/bin/**"]),
})

// Module-wide test run as set algebra over the package graph. The excluded
// sets run in dedicated jobs (acceptance needs a devnet, cannon is slow
// MIPS emulation, the forge deployer package conflicts with forge on
// PATH). S.Go.Packages and S.ImportClosure results settle to the same set
// type, so difference composes here the way file sets do in force.
const allPackages = S.Go.Packages({ pkgs: ["./..."] })

const excludedPackages = S.Go.Packages({
  pkgs: [
    "./op-acceptance-tests/...",
    "./cannon/...",
    "./op-deployer/pkg/deployer/forge/...",
  ],
})

const testGo = S.Go.Test({
  pkgs: S.Files.difference(allPackages, excludedPackages),
  runner: "gotestsum",
  timeout: "10m",
  data: [goSrcs, opCore.superchainBundle],
})

// The repo's linter is its own Go binary (see linter/PACKAGE.ts); the tool
// edge replaces the justfile's build-customlint ordering.
const lintGo = S.Shell.Test({
  bin: linter.opGolangciLint,
  args: ["run", "./..."],
  data: [goSrcs, goMod, opCore.superchainBundle],
})

// `go mod tidy -diff` is Generate check mode over the module files:
// --write tidies, check fails on drift.
const tidyGoMod = S.Generate({
  bin: S.Go.bin,
  args: ["mod", "tidy"],
  data: [goSrcs, goMod, goSum],
  changes: ["go.mod", "go.sum"],
})

const checkOpGethVersion = S.Shell.Test({
  bin: S.Go.bin,
  args: ["run", "./ops/scripts/check-op-geth-version"],
  data: [goMod],
})

// Semgrep over the repo's own rule set in .semgrep/rules, with the rule
// tests as their own target.
const semgrep = S.Shell.Test({
  bin: S.Host.bin("semgrep"),
  args: ["scan", "--config", ".semgrep/rules", "--error"],
  data: [goSrcs, S.Filegroup({ srcs: S.glob([".semgrep/**"]) })],
})

// All stamped release binaries, one label; the justfile's build-go.
const build = S.Filegroup({
  srcs: [
    opNode.binary,
    opBatcher.binary,
    opProposer.binary,
    opChallenger.binary,
    opDisputeMon.binary,
    cannon.binary,
  ],
})

const images = S.Filegroup({
  srcs: [
    opNode.image,
    opBatcher.image,
    opProposer.image,
    opChallenger.image,
    opDisputeMon.image,
  ],
})

// Filegroup groups files, Suite groups tests, Alias renames one target. A
// dependency edge always means "materialize files", never "execute".
const preCommit = S.Suite({
  tests: [tidyGoMod, lintGo],
})

const prePush = S.Suite({
  tests: [tidyGoMod, lintGo, testGo],
})

// What CI must hold green. Per-target graph keying subsumes
// ops/check-changed: instead of hand-maintained path filters deciding
// which jobs run, an unaffected target is a cache hit and costs nothing.
const ci = S.Suite({
  tests: [
    testGo,
    lintGo,
    tidyGoMod,
    checkOpGethVersion,
    semgrep,
    opService.generateMocks,
    opNode.generateMocks,
    opCore.superchainHash,
    contracts.test,
    contracts.snapshots,
    contracts.semverLock,
    contracts.auditSurface,
    rust.format,
    rust.clippy,
    rust.test,
    rust.deny,
    cannon.test,
    opE2e.test,
    opE2e.faultProofs,
  ],
})

// The GitHub workflows that remain GitHub-native (PR title convention,
// dependency review) stay hand-written; the test pipeline is emitted from
// the graph. Check mode fails on drift; --write regenerates.
const githubCi = S.Github.Ci({
  workflows: {
    test: { on: { push: ["develop"], pullRequest: true, dispatch: true }, run: ci },
  },
  changes: [".github/workflows/**"],
})

const commit = S.Git.Commit({
  gates: [preCommit],
  message: S.Agent.Codex("luna"),
})

const pr = S.Git.Pr({
  gates: [prePush],
  secrets: [S.Secret("GITHUB_TOKEN")],
  sandbox: { network: true },
})

// The registry pin and every committed artifact derived from it (Go zip
// hash, kona json, op-reth chain specs) move together or not at all; this
// is the justfile's sync-superchain as one label.
const syncSuperchain = S.Suite({
  tests: [opCore.superchainHash, rust.syncSuperchain],
})

export const Package = S.Package({
  defaultVisibility: "public",
  targets: {
    build,
    checkOpGethVersion,
    ci,
    commit,
    githubCi,
    images,
    lintGo,
    pr,
    preCommit,
    prePush,
    semgrep,
    syncSuperchain,
    testGo,
    tidyGoMod,
  },
})
