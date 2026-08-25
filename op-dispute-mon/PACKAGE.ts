/// <reference path="../smithers.d.ts" />
import { Smithers as S } from "@smthrs/targets"
import { Package as opCore } from "../op-core/PACKAGE.js"

// Same shape as op-batcher; see op-node/PACKAGE.ts for rule rationale.
const srcs = S.Filegroup({
  srcs: S.glob(["**", "!bin/**"]),
})

const binary = S.Go.Binary({
  pkg: "./cmd",
  out: "bin/op-dispute-mon",
  stamp: {
    "main.GitCommit": S.Stamp.commit,
    "main.GitDate": S.Stamp.commitDate,
  },
  data: [srcs, opCore.superchainBundle],
})

const test = S.Go.Test({
  pkgs: ["./..."],
  data: [srcs, opCore.superchainBundle],
})

const image = S.Docker.Bake({
  config: S.file("//docker-bake.hcl"),
  target: "op-dispute-mon",
  data: [srcs, opCore.superchainBundle],
})

export const Package = S.Package({
  targets: { binary, image, srcs, test },
})
