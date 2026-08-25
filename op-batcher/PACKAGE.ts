/// <reference path="../smithers.d.ts" />
import { Smithers as S } from "@smthrs/targets"
import { Package as opCore } from "../op-core/PACKAGE.js"

// op-batcher, op-proposer, op-challenger, and op-dispute-mon share this
// shape: a stamped Go binary from ./cmd, graph-keyed tests, and a bake
// image. See op-node/PACKAGE.ts for the S.Go.Binary and S.Docker.Bake
// rationale.
const srcs = S.Filegroup({
  srcs: S.glob(["**", "!bin/**"]),
})

const binary = S.Go.Binary({
  pkg: "./cmd",
  out: "bin/op-batcher",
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
  target: "op-batcher",
  data: [srcs, opCore.superchainBundle],
})

export const Package = S.Package({
  targets: { binary, image, srcs, test },
})
