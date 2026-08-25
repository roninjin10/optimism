/// <reference path="../smithers.d.ts" />
import { Smithers as S } from "@smthrs/targets"
import { Package as opCore } from "../op-core/PACKAGE.js"

const srcs = S.Filegroup({
  srcs: S.glob(["**"]),
})

// Mockery mocks are committed codegen: check mode fails on drift, --write
// regenerates. S.Go.Generate runs go generate over the package graph with
// the generator tools (mockery, pinned by mise) declared as inputs, so a
// mockery bump re-checks every mock.
const generateMocks = S.Go.Generate({
  pkgs: ["./..."],
  tools: [S.Mise.bin("mockery")],
  data: [srcs],
  changes: ["**/mocks/**"],
})

const test = S.Go.Test({
  pkgs: ["./..."],
  data: [srcs, opCore.superchainBundle],
})

export const Package = S.Package({
  targets: { generateMocks, srcs, test },
})
