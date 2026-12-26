//! Travel of a brush tip. Position follows the centre line; contact variables
//! are interpolated separately so a corner cannot invent a pressure spike.

use std::array;

pub(crate) const STRIDE: usize = 8;
pub(crate) const MAX_VERTICES: usize = 65_536;
type Vertex = [f64; STRIDE];

fn mix(a: Vertex, b: Vertex, t: f64) -> Vertex {
    array::from_fn(|i| a[i] + (b[i] - a[i]) * t)
}

fn distance(a: Vertex, b: Vertex) -> f64 {
    (a[0] - b[0]).hypot(a[1] - b[1])
}

/// Cardinal spline for a firm point. A soft tuft drags behind the handle,
/// taking a weighted average through a change of direction.
fn curve(nodes: &[Vertex], i: usize, t: f64, soft: bool) -> Vertex {
    let a = nodes[i];
    let b = nodes[i + 1];
    let last = nodes.len() - 1;
    let prev = nodes[i.saturating_sub(1)];
    let next = nodes[(i + 2).min(last)];
    let mut v = mix(a, b, t);
    for k in 0..2 {
        let p = if i == 0 { 2. * a[k] - b[k] } else { prev[k] };
        let q = if i + 1 == last {
            2. * b[k] - a[k]
        } else {
            next[k]
        };
        // Bend the straight segment according to its adjacent changes of direction.
        let incoming = p - 2. * a[k] + b[k];
        let outgoing = a[k] - 2. * b[k] + q;
        v[k] += if soft {
            ((1. - t).powi(3) * incoming + t.powi(3) * outgoing) / 6.
                + 0.45 * (incoming + outgoing) * (t * (1. - t)).powi(2)
        } else {
            -0.48 * t * (1. - t) * ((1. - t) * incoming + t * outgoing)
        };
    }
    v
}

const REST: f64 = std::f64::consts::FRAC_PI_2 - 0.6;

/// A tilted pen steers a chisel across the barrel. Treat opposite ends
/// of the blade as one axis. Near upright the azimuth is unstable, so
/// retain the last direction and pick it up gradually on the next tilt.
fn steer(previous: Option<f64>, tilt: [f64; 2]) -> f64 {
    let [tx, ty] = tilt;
    let target = tx.atan2(-ty);
    let lean = tx.hypot(ty);
    let last = previous.unwrap_or(REST);
    let half_turn = std::f64::consts::PI;
    let gap = target - last;
    let nearest = gap - (gap / half_turn).round() * half_turn;
    let rate = if previous.is_some() {
        0.15 * ((lean - 13.) / 20.).clamp(0., 1.)
    } else if lean >= 25. {
        1.
    } else {
        0.
    };
    last + nearest * rate
}

/// The grid specifies origin, pixels per unit, spacing, recorded zoom, pen and soft tip.
/// Returned records are x, y, pressure, speed in screen pixels/ms, two tilt angles in degrees, chisel angle in radians and arc length.
#[cfg_attr(feature = "wasm", wasm_bindgen::prelude::wasm_bindgen)]
pub fn wb_tip_path(points: &[f64], samples: &[f64], grid: &[f64]) -> Vec<f64> {
    let &[x, y, scale, spacing, zoom, pen, soft] = grid else {
        return vec![];
    };
    let count = points.len() / 2;
    if count == 0
        || count > MAX_VERTICES
        || !points.len().is_multiple_of(2)
        || (!samples.is_empty() && samples.len() != count * 6)
        || !grid
            .iter()
            .chain(points)
            .chain(samples)
            .all(|v| v.is_finite())
        || scale <= 0.
        || spacing <= 0.
        || zoom <= 0.
    {
        return vec![];
    }
    let mut input = Vec::<Vertex>::with_capacity(count);
    let mut speed = 0.55;
    let mut angle = None;
    for (i, p) in points.chunks_exact(2).enumerate() {
        let mut force = 0.5;
        let mut tilt = [0.; 2];
        if !samples.is_empty() {
            let s = &samples[6 * i..];
            if pen != 0. {
                force = s[2].clamp(0., 1.);
                tilt = [s[4].clamp(-90., 90.), s[5].clamp(-90., 90.)];
            }
            if i > 0 {
                let elapsed = (s[3] - samples[6 * i - 3]).max(4.);
                let delta = (p[0] - points[i * 2 - 2]).hypot(p[1] - points[i * 2 - 1]);
                let movement = (delta * zoom / elapsed).min(4.);
                if i == 1 {
                    speed = movement;
                    input[0][3] = speed;
                } else {
                    speed += (movement - speed) * elapsed / (elapsed + 22.);
                }
            }
        }
        let blade = if pen != 0. && soft == 0. {
            let next = steer(angle, tilt);
            angle = Some(next);
            next
        } else {
            REST
        };
        input.push([
            (p[0] - x) * scale,
            (p[1] - y) * scale,
            force,
            speed,
            tilt[0],
            tilt[1],
            blade,
            0.,
        ]);
    }
    if count == 1 {
        return if input[0].iter().all(|x| x.is_finite()) {
            input[0].to_vec()
        } else {
            vec![]
        };
    }
    // Stop subdividing straight runs early and retain both endpoints.
    let mut path = Vec::with_capacity(2 * count);
    path.push(input[0]);
    let mut length = 0.;
    for i in 0..count - 1 {
        let deviation = distance(
            curve(&input, i, 0.5, soft != 0.),
            mix(input[i], input[i + 1], 0.5),
        );
        let steps = ((deviation / 0.12).sqrt().ceil() as usize).clamp(2, 24);
        for step in 1..=steps {
            let mut v = curve(&input, i, step as f64 / steps as f64, soft != 0.);
            let prev = path.last_mut().unwrap();
            let d = distance(*prev, v);
            length += d;
            v[7] = length;
            if d > 0. { path.push(v) } else { *prev = v }
        }
    }
    if !length.is_finite() {
        return vec![];
    }
    let stride = spacing.max(length / (MAX_VERTICES - 2) as f64);
    let mut out = Vec::with_capacity(STRIDE * (2 + (length / stride) as usize));
    out.extend(path[0]);
    let mut at = stride;
    for pair in path.windows(2) {
        let start = pair[0][7];
        let end = pair[1][7];
        while at < end && out.len() < (MAX_VERTICES - 1) * STRIDE {
            out.extend(mix(pair[0], pair[1], (at - start) / (end - start)));
            at += stride;
        }
    }
    if path.len() > 1 {
        if at - length >= stride * 0.7 && out.len() > STRIDE {
            out.truncate(out.len() - STRIDE)
        }
        out.extend(*path.last().unwrap());
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    const GRID: [f64; 7] = [0., 0., 1., 1., 1., 1., 0.];
    #[test]
    fn joins_positions_and_contact_in_the_same_space() {
        let p = wb_tip_path(
            &[1., 4., 5., 4.],
            &[1., 4., 0.5, 0., 0., 0., 5., 4., 1., 10., 0., 45.],
            &[1., 3., 2., 2., 1., 1., 0.],
        );
        assert_eq!(&p[..3], &[0., 2., 0.5]);
        assert_eq!(&p[p.len() - STRIDE..][..6], &[8., 2., 1., 0.4, 0., 45.]);
        assert_eq!(p[p.len() - 1], 8.);
        assert!(
            p.chunks_exact(STRIDE)
                .all(|v| (v[2] - 0.5 - v[0] / 16.).abs() < 1e-8)
        );
    }
    #[test]
    fn handles_taps_and_rejects_nonfinite_points() {
        assert_eq!(
            wb_tip_path(&[1., 4., 1., 4.], &[], &GRID),
            [1., 4., 0.5, 0.55, 0., 0., REST, 0.]
        );
        assert!(wb_tip_path(&[1., f64::NAN], &[], &GRID).is_empty());
        assert!(wb_tip_path(&[1., 2.], &[0.], &GRID).is_empty());
    }
    #[test]
    fn bounds_the_cost_of_an_extreme_zoom() {
        let out = wb_tip_path(&[0., 0., 200000., 0.], &[], &[0., 0., 100., 1., 1., 0., 0.]);
        assert!(out.len() <= MAX_VERTICES * STRIDE);
        assert_eq!(out[out.len() - STRIDE], 20000000.);
    }
    #[test]
    fn the_chisel_turns_gradually_and_holds_its_direction_when_upright() {
        let broad = steer(None, [40., 0.]);
        let narrow = steer(None, [0., 40.]);
        assert!(broad.sin().abs() > 0.99 && narrow.sin().abs() < 0.01);
        assert_eq!(steer(Some(broad), [0., 0.]), broad);
        let step = steer(Some(broad), [0., 40.]);
        assert!(step.sin().abs() > 0.9 && step.sin().abs() < broad.sin().abs());
        let turned = (0..32).fold(step, |prev, _| steer(Some(prev), [0., 40.]));
        assert!(turned.sin().abs() < 0.03);
        assert!((steer(Some(turned), [0., -40.]) - turned).abs() < 0.01);
    }

    #[test]
    fn a_soft_tip_takes_the_inside_of_a_bend() {
        let line = [0., 40., 0., 0., 80., 0., 80., 40.];
        let mut grid = GRID;
        let firm = wb_tip_path(&line, &[], &grid);
        grid[6] = 1.;
        let soft = wb_tip_path(&line, &[], &grid);
        assert!(firm.chunks_exact(STRIDE).any(|v| v[1] < -2.));
        assert!(soft.chunks_exact(STRIDE).all(|v| v[1] > 0.));
    }
}
