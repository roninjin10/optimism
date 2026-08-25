/// <reference path="../smithers.d.ts" />
import { Smithers as S } from "@smthrs/targets"

const srcs = S.Filegroup({
  srcs: S.glob(["**", "!bin/**"]),
})

// The repo lints with its own golangci-lint build that links the custom
// analyzers under linter/analyzers. The linter is itself a Go binary
// target, so //:lintGo depends on it like any other tool and rebuilds it
// only when an analyzer changes.
const opGolangciLint = S.Go.Binary({
  pkg: ".",
  out: "bin/op-golangci-lint",
  data: [srcs],
})

export const Package = S.Package({
  targets: { opGolangciLint, srcs },
})
