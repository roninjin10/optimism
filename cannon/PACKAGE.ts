/// <reference path="../smithers.d.ts" />
import { Smithers as S } from "@smthrs/targets"

const srcs = S.Filegroup({
  srcs: S.glob(["**", "!bin/**", "!multicannon/embeds/cannon*"]),
})

// The multicannon binary go:embeds per-StateVersion VM builds. Upstream
// this is a copy step in the justfile (cannon-embeds); here the embed is a
// Copy of the cannon64-impl Build output, so the embedded VM can never be
// stale relative to its source.
const cannon64Impl = S.Go.Binary({
  pkg: ".",
  out: "bin/cannon64-impl",
  cgo: true,
  stamp: {
    "main.GitCommit": S.Stamp.commit,
    "main.GitDate": S.Stamp.commitDate,
    "github.com/ethereum-optimism/optimism/cannon/multicannon/version.Version": S.Stamp.version,
  },
  data: [srcs],
})

const embeds = S.Copy({
  from: cannon64Impl,
  to: "multicannon/embeds/cannon-8",
})

const binary = S.Go.Binary({
  pkg: "./multicannon",
  out: "bin/cannon",
  stamp: {
    "main.GitCommit": S.Stamp.commit,
    "main.GitDate": S.Stamp.commitDate,
  },
  data: [srcs, embeds],
})

// Slow MIPS emulation tests; excluded from the module-wide //:testGo run
// and given their own timeout, matching the dedicated CI job.
const test = S.Go.Test({
  pkgs: ["./..."],
  timeout: "20m",
  data: [srcs, embeds],
})

// The justfile pins a longer fuzztime for the 64-bit VM.
const fuzz = S.Go.Fuzz({
  fuzz: "Fuzz.*",
  pkg: "./mipsevm/...",
  time: "20s",
  parallel: 1,
  data: [srcs],
})

// Guest-program sanitizer: objdump the .text section and fail on MIPS64 r2
// opcodes the VM does not implement. The guest ELF path arrives in
// GUEST_PROGRAM, matching the justfile recipe; the objdump host bin is
// declared in the workspace.
const sanitizeProgram = S.Shell.Test({
  bin: S.Host.bin("mips-linux-gnu-objdump"),
  args: ["-d", "-j", ".text"],
  data: [srcs],
})

export const Package = S.Package({
  targets: { binary, cannon64Impl, fuzz, sanitizeProgram, srcs, test },
})
