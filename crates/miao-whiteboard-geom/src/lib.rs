//! Whiteboard geometry, compiled to WebAssembly for the editor and the CLI.
//!
//! The geometry must give the same numbers as the editor: derived
//! geometry is written into board files. `js` reproduces the JavaScript
//! number semantics the ports rely on.

mod fdlibm;
pub mod js;
pub mod routing;
pub mod shape_paths;
pub mod ink;
pub mod brush;
pub mod trajectory;
pub mod nib;
pub mod pigment;
pub mod materials;
pub mod draft;
pub mod replay;
pub mod snapping;
pub mod arrow_layout;
pub mod labels;
pub mod end_snap;
pub mod bend_drag;
pub mod hit_test;
pub mod free_space;
pub mod geometry;
pub mod figure;
pub mod lettering;

#[cfg(feature = "wasm")]
mod wasm;

#[cfg(any(test, feature = "native-test"))]
pub mod wasm_native;
