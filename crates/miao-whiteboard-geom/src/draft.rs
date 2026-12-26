//! Pencil washes and pressure outlines on a premultiplied patch of a drawing.
//! Each pass follows the long axis of the shape. Neighboring bands vary in
//! width, position and pressure, with a second set of strokes crossing them.

#[cfg(feature = "wasm")]
use wasm_bindgen::prelude::wasm_bindgen;

fn grain(x: i32, y: i32, salt: u32) -> f32 {
    let bits = (x as u32).wrapping_mul(0x9e37_79b1)
        ^ (y as u32).rotate_left(13).wrapping_mul(0x1b87_3593)
        ^ salt;
    let mixed = (bits ^ (bits >> 15)).wrapping_mul(0xb529_7a4d);
    (mixed >> 16) as f32 / 65535.0 - 0.5
}

// The wash is a sequence of bowed sweeps. Find where the centre of the nib
// enters and leaves the shape, then draw the *whole* tip, including its ends.
// Keeping each pass separate avoids darkening the inside of a single stroke.
struct Sweep {
    slope: f32,
    bow: f32,
    offset: f32,
    radius: f32,
    ink: f32,
    shear: f32,
    seed: u32,
}

impl Sweep {
    fn new(row: i32, span: f32, pitch: f32, seed: u32, second: bool) -> Self {
        let pick = |k| grain(row, k, seed);
        let bow = (span * 0.057).min(2.15 * pitch);
        Self {
            slope: pick(1) * 0.081,
            bow: bow * (0.9 + pick(2) * 1.25),
            offset: pitch * (row as f32 + 0.4 * pick(3)),
            radius: pitch * (0.474 + 0.19 * pick(4)),
            ink: if second {
                0.37 + 0.27 * pick(5)
            } else {
                0.697 + 0.15 * pick(5)
            },
            shear: 0.28 + 0.9 * pick(6),
            seed: seed.wrapping_add(row as u32),
        }
    }
    fn height(&self, u: f32, span: f32) -> f32 {
        let t = 2. * u / span;
        self.offset + self.slope * u + self.bow * (t * t - 0.3)
    }
    fn lay(&self, u: f32, span: f32, signed: f32, width: f32) -> f32 {
        let v = signed.abs() / width;
        let feather = ((1. - v) * width + 0.5).clamp(0., 1.);
        let hair = grain(
            (v * 20.).floor() as i32,
            (u / span * 6.).floor() as i32,
            self.seed,
        );
        let pressure = 1. + 0.18 * hair + 0.19 * grain(1, 3, self.seed) * u / span;
        (self.ink * pressure * feather).clamp(0., 1.)
    }
}

struct Mask<'a> {
    width: usize,
    height: usize,
    cover: &'a [f32],
    axis: [f32; 2],
}

impl Mask<'_> {
    fn contains(&self, u: f32, v: f32) -> bool {
        let [dx, dy] = self.axis;
        let x = self.width as f32 * 0.5 + u * dx - v * dy;
        let y = self.height as f32 * 0.5 + u * dy + v * dx;
        x >= 0.
            && x < self.width as f32
            && y >= 0.
            && y < self.height as f32
            && self.cover[(y as usize) * self.width + (x as usize)] > 0.35
    }

    // Let the hand follow a bowed lower contour instead of arching
    // every pass upwards. Sample in the direction of the long axis.
    fn bend(&self, span: f32, reach: f32, pitch: f32) -> f32 {
        let limit = span * 0.5;
        let step = (pitch * 0.33).max(1.);
        let mut bottom = [f32::NEG_INFINITY; 7];
        let mut u = -limit;
        while u <= limit {
            let mut v = reach;
            while v >= -reach {
                if self.contains(u, v) {
                    let i = (((u + limit) / span * 7.) as usize).min(6);
                    bottom[i] = bottom[i].max(v);
                    break;
                }
                v -= step;
            }
            u += step;
        }
        let depth = bottom[3] - 0.5 * (bottom[1] + bottom[5]);
        if !depth.is_finite() {
            return 1.;
        }
        1. - 2. * ((depth - pitch * 0.55) / (1.1 * pitch)).clamp(0., 1.)
    }

    // Traverse each band in the local coordinates of the nib. Clip only the
    // centre line to intervals in the mask. Re-entering it starts a new mark.
    fn shade(&self, pitch: f32, salt: u32, second: bool, layer: &mut [f32]) {
        let [dx, dy] = self.axis;
        let w = self.width as f32;
        let h = self.height as f32;
        let span = (dx.abs() * w + dy.abs() * h).max(1.);
        let count = ((dy.abs() * w + dx.abs() * h) / pitch * 0.5).ceil() as i32 + 2;
        let steps = (span * 0.5).ceil() as i32;
        let bend = self.bend(span, (dy.abs() * w + dx.abs() * h) * 0.5, pitch);
        for row in -count..=count {
            let mut sweep = Sweep::new(row, span, pitch, salt, second);
            sweep.bow *= bend;
            let mut start = None;
            for i in -steps..=steps + 1 {
                let u = i as f32;
                let v = sweep.height(u, span);
                if i <= steps && self.contains(u, v) {
                    if start.is_none() {
                        start = Some(u);
                    }
                } else if let Some(begin) = start.take() {
                    let finish = u - 1.;
                    let over = pitch * (0.18 + 0.79 * grain(row, i, salt));
                    let a = begin - over;
                    let b = finish - pitch * (0.79 * grain(i, row, salt) - 0.09);
                    if b <= a {
                        continue;
                    }
                    let half = sweep.radius;
                    let across = half * 1.4 + 1.;
                    // The sweep is a quadratic, so its bend between endpoints is bounded.
                    let curve = sweep.bow.abs() * ((b - a) / span).powi(2);
                    let va = sweep.height(a, span);
                    let vb = sweep.height(b, span);
                    let ax = w * 0.5 + a * dx - va * dy;
                    let ay = h * 0.5 + a * dy + va * dx;
                    let bx = w * 0.5 + b * dx - vb * dy;
                    let by = h * 0.5 + b * dy + vb * dx;
                    let x0 = (ax.min(bx) - across - curve * dy.abs()).floor() as usize;
                    let x1 =
                        ((ax.max(bx) + across + curve * dy.abs()).ceil() as usize).min(self.width);
                    let y0 = (ay.min(by) - across - curve * dx.abs()).floor() as usize;
                    let y1 =
                        ((ay.max(by) + across + curve * dx.abs()).ceil() as usize).min(self.height);
                    for y in y0..y1 {
                        let cy = y as f32 + 0.5 - h * 0.5;
                        for x in x0..x1 {
                            let cx = x as f32 + 0.5 - w * 0.5;
                            let along = cx * dx + cy * dy;
                            let off = cy * dx - cx * dy - sweep.height(along, span);
                            if off.abs() > across {
                                continue;
                            }
                            let slant = along + off * sweep.shear;
                            let ends = (a - slant).max(slant - b);
                            if ends > half {
                                continue;
                            }
                            let width = half
                                * (1.
                                    + 0.21 * grain(row, 8, salt) * (along / span)
                                    + 0.05 * off.signum());
                            let bevel = (ends - (width * 0.22)).max(0.);
                            let rounded = if bevel > 0. {
                                (off * off + bevel * bevel).sqrt()
                            } else {
                                off
                            };
                            let mut ink = sweep.lay(along, span, rounded, width);
                            if second {
                                let finish = ((slant - a).min(b - slant) / pitch).clamp(0., 1.);
                                let shade = (cy / h + 0.46).clamp(0., 1.);
                                ink *= finish * (0.22 + 1.1 * shade);
                            }
                            let pixel = &mut layer[y * self.width + x];
                            *pixel += ink * (1. - *pixel);
                        }
                    }
                }
            }
        }
    }
}

fn draft_ink(
    w: usize,
    h: usize,
    cover: &[f32],
    dx: f32,
    dy: f32,
    pitch: f32,
    seed: u32,
) -> Vec<f32> {
    let mut layer = vec![0.; w * h];
    let mut mask = Mask {
        width: w,
        height: h,
        cover,
        axis: [dx, dy],
    };
    mask.shade(pitch, seed, false, &mut layer);
    // A lighter return pass crosses the gaps, following a different arc.
    mask.axis = [dx * 0.985 - dy * 0.172, dy * 0.985 + dx * 0.172];
    mask.shade(pitch * 0.84, seed ^ 0xa121, true, &mut layer);
    layer
}

/// The source mask is tightly packed. Output slices start at the patch's
/// top left and retain the parent surface's stride. An empty under-plane
/// means there is no layer below to update.
#[cfg_attr(feature = "wasm", wasm_bindgen)]
#[allow(clippy::too_many_arguments)]
pub fn draft_paint(
    layout: &[u32],
    settings: &[f32],
    coverage: &[f32],
    pigment: &[f32],
    red: &mut [f32],
    green: &mut [f32],
    blue: &mut [f32],
    alpha: &mut [f32],
    rest: &mut [f32],
    pale: &mut [f32],
    rim: &mut [f32],
) -> bool {
    let &[wide, tall, stride, seed, line] = layout else {
        return false;
    };
    let &[r, g, b, opacity, dx, dy, spacing, dark] = settings else {
        return false;
    };
    if wide == 0
        || tall == 0
        || wide > stride
        || (line == 0 && (dx.abs() > 1.001 || dy.abs() > 1.001))
        || !(0. ..=1.).contains(&opacity)
        || spacing <= 0.0
        || settings.iter().any(|v| !v.is_finite())
    {
        return false;
    }
    let (w, h, pitch) = (wide as usize, tall as usize, stride as usize);
    let Some(size) = (h - 1).checked_mul(pitch).and_then(|n| n.checked_add(w)) else {
        return false;
    };
    if [red.len(), green.len(), blue.len(), alpha.len()]
        .iter()
        .any(|&n| n < size)
        || [rest.len(), pale.len(), rim.len()]
            .iter()
            .any(|&n| n > 0 && n < size)
        || coverage.len() < w * h
        || pigment.len() < w * h
    {
        return false;
    }
    let paper = if dark > 0.5 { 0.1 } else { 1.0 };
    let hatch = line == 0 && spacing >= 1.2;
    // Layering a broad colour deepens its tint. Keep translucent marks
    // continuous across the full opacity range.
    let base_opacity = if hatch {
        1. - (1. - opacity).powi(2)
    } else {
        opacity
    };
    let solid = base_opacity >= 0.9 && line == 0;
    // Lighter pigments let more of the paper show between adjacent passes.
    let fullness = if dark > 0.5 {
        0.81
    } else {
        ((0.83 - r.max(g).max(b)) * 2.5).clamp(-0.35, 0.9)
    };
    let scribbles = hatch.then(|| draft_ink(w, h, coverage, dx, dy, spacing * 1.42, seed));
    for y in 0..h {
        for x in 0..w {
            let src = y * w + x;
            let dst = y * pitch + x;
            let mask = coverage[src];
            let shade = if let Some(data) = &scribbles {
                data[src]
            } else {
                mask
            };
            if mask <= 0. && shade <= 0. {
                continue;
            }
            let tooth = grain(x as i32, y as i32, seed);
            let paint = if line != 0 {
                let deposit = pigment[src] / mask.max(0.001);
                mask * (0.89 + 0.11 * deposit + 0.03 * tooth).clamp(0., 1.)
            } else if hatch {
                // As the nib leaves the shape it lifts, leaving a thinner fringe.
                let inside = mask.clamp(0., 1.);
                let filled = shade + fullness * shade * (1. - shade);
                let dry = shade * (0.58 + 0.18 * tooth);
                dry + (filled - dry) * inside
            } else {
                shade
            };
            let amount = if solid { paint.max(mask) } else { paint } * base_opacity;
            let keep = 1. - amount;
            // A first coat shows paper through the pigment. Darker ink gains depth where two passes overlap.
            let dye = if hatch && dark < 0.5 {
                paint * (0.88 + 0.12 * paint)
            } else {
                paint
            } * base_opacity;
            let base = (amount - dye) * paper;
            red[dst] = red[dst] * keep + r * dye + base;
            green[dst] = green[dst] * keep + g * dye + base;
            blue[dst] = blue[dst] * keep + b * dye + base;
            alpha[dst] = alpha[dst] * keep + amount;
            if !rest.is_empty() {
                rest[dst] *= keep;
            }
            if !pale.is_empty() {
                pale[dst] *= keep;
            }
            if !rim.is_empty() {
                rim[dst] *= keep;
            }
        }
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pencil_load_changes_along_a_sweep_and_is_repeatable() {
        let mut mask = vec![0.; 120 * 70];
        for y in 14..56 {
            mask[y * 120 + 12..y * 120 + 108].fill(1.);
        }
        let render = |seed| draft_ink(120, 70, &mask, 1., 0., 8., seed);
        let strokes = render(17);
        assert_eq!(strokes, render(17));
        assert_ne!(strokes, render(18));
        assert!(
            strokes
                .iter()
                .zip(&mask)
                .any(|(&s, &m)| m == 0. && s > 0.25)
        );
        assert!(strokes.iter().zip(&mask).any(|(&s, &m)| m == 1. && s < 0.3));
        assert!(strokes.iter().all(|v| (0. ..=1.).contains(v)));
    }

    #[test]
    fn visible_cells_only_and_row_padding_is_untouched() {
        let mut red = [0.0; 5];
        let mut alpha = [0.0; 5];
        let mut rest = [1.0; 5];
        assert!(draft_paint(
            &[2, 2, 3, 14, 0],
            &[1.0, 0.2, 0.4, 1.0, 1.0, 0.0, 0.8, 0.0],
            &[1.0, 0.0, 1.0, 0.5],
            &[1.0; 4],
            &mut red,
            &mut [0.0; 5],
            &mut [0.0; 5],
            &mut alpha,
            &mut rest,
            &mut [],
            &mut []
        ));
        assert_eq!(red, [1.0, 0.0, 0.0, 1.0, 0.5]);
        assert_eq!(alpha, red);
        assert_eq!(rest, [0.0, 1.0, 1.0, 0.0, 0.5]);
    }

    #[test]
    fn short_output_is_refused_before_writing() {
        let mut red = [0.5; 3];
        assert!(!draft_paint(
            &[2, 2, 3, 14, 0],
            &[1.0; 8],
            &[1.0; 4],
            &[1.0; 4],
            &mut red,
            &mut [0.0; 5],
            &mut [0.0; 5],
            &mut [0.0; 5],
            &mut [],
            &mut [],
            &mut []
        ));
        assert_eq!(red, [0.5; 3]);
    }
}
