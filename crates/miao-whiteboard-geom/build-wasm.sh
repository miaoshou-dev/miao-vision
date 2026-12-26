#!/usr/bin/env sh
set -eu
crate_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
repo_root=$(CDPATH= cd -- "$crate_dir/../.." && pwd)
out_dir=${1:-"$repo_root/packages/miao-viz-cli/src/review/whiteboard-geom"}
target_dir=${TMPDIR:-/tmp}/miao-whiteboard-geom-target
command -v rustup >/dev/null 2>&1 || { echo 'rustup is required' >&2; exit 1; }
command -v wasm-bindgen >/dev/null 2>&1 || { echo 'wasm-bindgen-cli 0.2.117 is required' >&2; exit 1; }
rustup target list --installed | grep -qx wasm32-unknown-unknown || { echo 'install the wasm32-unknown-unknown Rust target first' >&2; exit 1; }
cargo build --manifest-path "$crate_dir/Cargo.toml" --target-dir "$target_dir" --target wasm32-unknown-unknown --release --features wasm
mkdir -p "$out_dir"
wasm-bindgen --target web --out-dir "$out_dir" "$target_dir/wasm32-unknown-unknown/release/miao_whiteboard_geom.wasm"
rm -f "$out_dir/miao_whiteboard_geom.d.ts" "$out_dir/miao_whiteboard_geom_bg.wasm.d.ts"
