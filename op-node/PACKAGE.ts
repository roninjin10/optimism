/// <reference path="../smithers.d.ts" />
import { Smithers as S } from "@smthrs/targets"
import { Package as opCore } from "../op-core/PACKAGE.js"

const srcs = S.Filegroup({
  srcs: S.glob(["**", "!bin/**"]),
})

// S.Go.Binary is keyed on the package import graph reachable from pkg, not
// on a directory tree: an edit elsewhere in the module re-links this binary
// only when the graph reaches it. CGO is off by default, matching
// justfiles/go.just. stamp maps Smithers stamp variables onto the ldflags
// -X pairs the justfiles compute from git; stamped values do not
// participate in the cache key, which is Bazel's workspace-status split.
const binary = S.Go.Binary({
  pkg: "./cmd",
  out: "bin/op-node",
  stamp: {
    "main.GitCommit": S.Stamp.commit,
    "main.GitDate": S.Stamp.commitDate,
    "github.com/ethereum-optimism/optimism/op-node/version.Version": S.Stamp.version,
    "github.com/ethereum-optimism/optimism/op-node/version.Meta": S.Stamp.versionMeta,
  },
  data: [srcs, opCore.superchainBundle],
})

const test = S.Go.Test({
  pkgs: ["./..."],
  data: [srcs, opCore.superchainBundle],
})

const generateMocks = S.Go.Generate({
  pkgs: ["./..."],
  tools: [S.Mise.bin("mockery")],
  data: [srcs],
  changes: ["**/mocks/**"],
})

// Fuzz targets from the justfile's fuzz recipe. One worker per target
// (parallel: 1) so concurrent runs do not starve workers into missing the
// fuzztime deadline. The corpus is a cached artifact, so crashes found in
// CI replay locally.
const fuzzTarget = (name: string) => {
  return S.Go.Fuzz({
    fuzz: name,
    pkg: "./rollup/derive",
    time: "10s",
    parallel: 1,
    data: [srcs],
  })
}

const fuzz = S.Suite({
  tests: [
    fuzzTarget("FuzzL1InfoBedrockRoundTrip"),
    fuzzTarget("FuzzL1InfoEcotoneRoundTrip"),
    fuzzTarget("FuzzL1InfoBedrockAgainstContract"),
    fuzzTarget("FuzzUnmarshallLogEvent"),
    fuzzTarget("FuzzParseFrames"),
  ],
})

// Image targets wrap docker buildx bake over docker-bake.hcl; the bake
// target name is the contract with the existing file. Stamp variables feed
// GIT_COMMIT/GIT_DATE/IMAGE_TAGS.
const image = S.Docker.Bake({
  config: S.file("//docker-bake.hcl"),
  target: "op-node",
  data: [srcs, opCore.superchainBundle],
})

export const Package = S.Package({
  targets: { binary, fuzz, generateMocks, image, srcs, test },
})
