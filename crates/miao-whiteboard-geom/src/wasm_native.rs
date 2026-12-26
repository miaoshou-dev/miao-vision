//! Native access to the geometry routines exported by the WASM facade.
//!
//! This module mirrors the wire-level array formats used by the browser ABI,
//! allowing the same route and geometry operations to be tested natively.

use crate::routing::{self as r, BendAxis, ElbowShape, RouteBox, Side};

pub type Pt = [f64; 2];

fn points(values: &[f64]) -> Vec<Pt> {
    values.chunks_exact(2).map(|pair| [pair[0], pair[1]]).collect()
}

fn flat(values: &[Pt]) -> Vec<f64> {
    values.iter().flat_map(|point| point.iter().copied()).collect()
}

fn box_from(values: &[f64]) -> RouteBox {
    RouteBox { x: values[0], y: values[1], w: values[2], h: values[3] }
}

pub fn route_segments(coords: &[f64]) -> Vec<f64> {
    let mut output = Vec::new();
    for segment in r::route_segments(&points(coords)) {
        output.extend_from_slice(&[segment.a[0], segment.a[1], segment.b[0], segment.b[1], segment.dx, segment.dy, segment.len, segment.dir[0], segment.dir[1]]);
    }
    output
}

pub fn plan_elbow_route(two_boxes: &[f64], from_side: u8, to_side: u8, jog: f64, offsets: [f64; 2]) -> Vec<f64> {
    if two_boxes.len() != 8 { return Vec::new(); }
    let (Some(from_side), Some(to_side)) = (Side::from_code(from_side), Side::from_code(to_side)) else { return Vec::new(); };
    let from = box_from(&two_boxes[..4]);
    let to = box_from(&two_boxes[4..]);
    let Some(plan) = r::plan_elbow_route(&from, from_side, &to, to_side, jog, offsets) else { return Vec::new(); };
    let shape = match plan.shape { ElbowShape::Level => 0.0, ElbowShape::Z => 1.0, ElbowShape::U => 2.0, ElbowShape::Loop => 3.0, ElbowShape::Corner => 4.0, ElbowShape::Four => 5.0 };
    let mut output = vec![shape, f64::from(plan.jog.is_some()), plan.jog.unwrap_or(0.0)];
    output.extend(flat(&plan.pts));
    output
}

pub fn build_route_from_bends(two_boxes: &[f64], sides: [Option<u8>; 2], first_axis: u8, bends: &[f64], clearance: f64, offsets: [f64; 2]) -> Vec<f64> {
    if two_boxes.len() != 8 { return vec![255.0]; }
    let axis = if first_axis == 0 { BendAxis::H } else { BendAxis::V };
    let (Some(from_side), Some(to_side)) = (sides[0].and_then(Side::from_code), sides[1].and_then(Side::from_code)) else { return vec![255.0]; };
    let from = box_from(&two_boxes[..4]);
    let to = box_from(&two_boxes[4..]);
    match r::build_route_from_bends(&from, Some(from_side), &to, Some(to_side), axis, bends, clearance, offsets) {
        Ok(route) => { let mut output = vec![-1.0]; output.extend(flat(&route)); output }
        Err(problem) => vec![problem as u8 as f64],
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn plans_and_flattens_an_elbow_route() {
        let encoded = plan_elbow_route(&[0.0, 0.0, 100.0, 80.0, 300.0, 20.0, 100.0, 80.0], 3, 2, 40.0, [0.0, 0.0]);
        assert!(encoded.len() >= 7);
        assert_eq!(encoded[0], 1.0);
        assert!(encoded[3..].chunks_exact(2).all(|point| point.iter().all(|v| v.is_finite())));
    }

    #[test]
    fn rejects_malformed_wire_boxes() {
        assert!(plan_elbow_route(&[1.0, 2.0], 0, 1, 0.0, [0.0, 0.0]).is_empty());
        assert_eq!(build_route_from_bends(&[], [Some(0), Some(1)], 0, &[], 0.0, [0.0, 0.0]), vec![255.0]);
    }
}
