/// <reference path="./smithers.d.ts" />
import { Smithers as S } from "@smthrs/targets"

// mise.toml is this repo's single version-pin authority: Go, Rust (stable
// plus a pinned nightly with cross targets), foundry, bun, python/uv, and
// the CLI tools CI depends on. S.Mise lifts it into a layer so every
// toolchain below derives its version from the same file instead of
// restating it; bumping mise.toml invalidates exactly the targets keyed on
// the tools that changed.
const mise = S.Mise({ config: S.file("//mise.toml") })

// One Go module spans the op-* components. The toolchain is keyed on
// go.mod/go.sum, and Go targets are keyed on the package import graph the
// way force's bundler builds are keyed on resolved graphs: an edit
// re-builds and re-tests only the packages whose graph reaches it. This
// subsumes ops/check-changed, the hand-rolled path-filter CI uses today.
const go = S.Go.Toolchain({
  mod: S.file("//go.mod"),
  sum: S.file("//go.sum"),
  versions: mise,
})

// The Rust workspace lives under rust/ (kona, op-reth, op-revm, op-alloy).
// rust-toolchain.toml and the mise nightly pin both apply: stable for
// builds, nightly for rustfmt.
const rust = S.Rust.Toolchain({
  workspace: S.file("//rust/Cargo.toml"),
  lockfile: S.file("//rust/Cargo.lock"),
  toolchain: S.file("//rust/rust-toolchain.toml"),
  versions: mise,
})

// Foundry for packages/contracts-bedrock; forge/cast/anvil versions come
// from the mise github pins.
const foundry = S.Foundry.Toolchain({
  config: S.file("//packages/contracts-bedrock/foundry.toml"),
  versions: mise,
})

// Host binaries this workspace admits. docker backs the bake image targets
// and the reproducible prestate builds; the MIPS objdump backs cannon's
// guest-program sanitizer; semgrep backs the security lint.
const host = S.Host({
  bins: ["docker", "semgrep", "mips-linux-gnu-objdump"],
})

// A multi-language workspace has no single runtime/packageManager pair, so
// toolchains generalizes those keys: each entry is a layer, composed the
// same way, and targets reach them through their namespaces (S.Go.*,
// S.Rust.*, S.Foundry.*).
export const Workspace = S.Workspace("optimism", {
  repository: "git+https://github.com/ethereum-optimism/optimism.git",
  cache: S.Cache({ directory: ".flows" }),
  toolchains: [mise, go, rust, foundry],
  host,
})
