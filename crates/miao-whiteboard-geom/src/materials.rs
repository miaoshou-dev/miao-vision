//! Paint one bounded span of a shape. The result holds opacity, the minimum
//! paper coverage, the amount of pigment and the fraction of body pigment.
//! The surface combines these with the layers already on the board.

use crate::pigment::{cloud_texture, sample_noise};
use std::sync::OnceLock;

const CHANNELS: usize = 4;
const EMPTY: [f64; CHANNELS] = [0.; CHANNELS];

fn ramp(value: f64) -> f64 {
    value.clamp(0., 1.)
}

fn smooth(low: f64, high: f64, value: f64) -> f64 {
    if value <= low {
        return 0.;
    }
    if value >= high {
        return 1.;
    }
    let fraction = (value - low) / (high - low);
    fraction * fraction * (3. - 2. * fraction)
}

struct Patch {
    width: usize,
    height: usize,
    unit: f64,
    thickness: f64,
    alpha: f64,
    lightness: f64,
    paper_x: f64,
    paper_y: f64,
}

impl Patch {
    fn read(args: &[f64]) -> Option<Self> {
        let &[
            width,
            height,
            unit,
            thickness,
            alpha,
            lightness,
            paper_x,
            paper_y,
            ..,
        ] = args
        else {
            return None;
        };
        if width < 1. || height < 1. || unit <= 0. || args.iter().any(|v| !v.is_finite()) {
            return None;
        }
        Some(Self {
            width: width as usize,
            height: height as usize,
            unit,
            thickness,
            alpha,
            lightness,
            paper_x,
            paper_y,
        })
    }

    fn paint<const N: usize>(
        &self,
        start: usize,
        samples: &[f32],
        shade: impl Fn(usize, usize, [f64; N]) -> [f64; CHANNELS],
    ) -> Vec<f64> {
        let count = samples.len() / N;
        if !samples.len().is_multiple_of(N)
            || start.saturating_add(count) > self.width.saturating_mul(self.height)
        {
            return Vec::new();
        }
        let mut result = Vec::with_capacity(CHANNELS * count);
        let mut col = start % self.width;
        let mut row = start / self.width;
        for input in samples.chunks_exact(N) {
            let values = std::array::from_fn(|i| f64::from(input[i]));
            result.extend_from_slice(&shade(col, row, values));
            col += 1;
            if col == self.width {
                row += 1;
                col = 0;
            }
        }
        result
    }
}

/// Coverage, depth, relief, paper tooth, drift, ink, stroke coverage and
/// distance to the outside of the mask on its half-resolution grid.
#[cfg_attr(feature = "wasm", wasm_bindgen::prelude::wasm_bindgen)]
pub fn marker_wash(args: &[f64], start: usize, samples: &[f32]) -> Vec<f64> {
    let Some(patch) = Patch::read(args) else {
        return vec![];
    };
    let [seed, dx, dy, bleed] = args[8..] else {
        return vec![];
    };
    let Patch {
        unit,
        thickness,
        alpha,
        lightness,
        ..
    } = patch;
    let cloud = cloud_texture();
    let pale = lightness > 0.95;
    let thin = alpha < 0.5;
    let build_weight = ((thickness - 20. * unit) / (40. * unit)).clamp(0.15, 1.);
    let (weak, reach) = if alpha < 0.95 {
        (0.3 + 0.7 * alpha, alpha)
    } else {
        (1., 1.)
    };
    patch.paint(
        start,
        samples,
        |col, row, [inside, deep, light, tooth, drift, laid, cover, outside]| {
            if inside <= 0. && laid <= 0.02 {
                return EMPTY;
            }
            if thin && lightness > 0.74 {
                let tint = smooth(0., (0.45 * thickness).min(13. * unit), deep + 0.5);
                return [ramp(inside * tint * alpha * 1.05), 0., 0., 0.];
            }

            let x = col as f64 + patch.paper_x;
            let y = row as f64 + patch.paper_y;
            let across = (y * dx - x * dy) / unit;
            let spill = if bleed > 0. && inside < 1. && (thin || laid > 0.) {
                let (base, swing) = if thin { (1., 1.6) } else { (0.6, 1.3) };
                let noise = sample_noise(cloud, across * 0.7 + seed, seed * 3.1);
                (1. - inside) * ramp(unit * (base + swing * noise) - 2. * outside + 0.5)
            } else {
                0.
            };
            if thin {
                let tint = cover.min(1.) * (inside + spill) * alpha * (0.78 + 0.2 * laid.min(2.6));
                return [ramp(tint), 0., 0., 0.];
            }

            let spill = spill * cover.min(1.);
            let lift = (inside + spill * 0.75) * reach;
            if lift <= 0. {
                return EMPTY;
            }
            let mut depth = 0.95;
            if thickness > 3. * unit {
                let build = 1.45 + (laid.clamp(0.92, 2.6) - 1.45) * build_weight;
                depth = 0.62 + 0.143 * build - 0.112 * light;
                if thickness > 5. * unit {
                    // Short return strokes collect on the shaded side of the form.
                    // Snap the wet boundary to rows, then let it break along the nib.
                    let along = (x * dx + y * dy) / unit;
                    let band = ((across + 0.7 * tooth) / 12.).floor();
                    let offset = sample_noise(cloud, along * 0.37 + seed, band * 49. + seed);
                    let side = col as f64 / patch.width as f64;
                    let down = row as f64 / patch.height as f64;
                    let shadow = (down - 0.65).max(side - 0.74);
                    let shade = 0.76 * shadow - 0.33 * light + 0.037 * drift + 0.072 * offset;
                    depth += (0.24 * ramp(16. * shade + 0.5)
                        + 0.13 * ramp(14. * (shade - 0.16) + 0.5))
                        * build_weight;
                    depth += 0.017 * sample_noise(cloud, along * 0.13 + seed, across * 8.);
                }
            }
            depth += 0.042 * tooth + 0.025 * drift;
            if inside > 0. && deep < 1.35 * unit && thickness > 4. * unit {
                depth += 0.105;
            }
            let density = depth * if pale { 0.6 } else { 1. } * weak * (inside + 0.55 * spill);
            [inside * alpha, lift, density, 0.]
        },
    )
}

struct Frame {
    sides: [f64; 4],
    bounds: [f64; 4],
    touched: [bool; 4],
    radius: f64,
}

impl Frame {
    fn new(bounds: [f64; 4], sides: [f64; 4], mask: u8) -> Self {
        let touched = std::array::from_fn(|i| mask & (1 << i) != 0);
        let radius = (0.42 * (sides[2] - sides[0]).min(sides[3] - sides[1]))
            .min(0.9 * (bounds[2] - bounds[0]).min(bounds[3] - bounds[1]));
        let sides = std::array::from_fn(|i| match (i < 2, touched[i]) {
            (true, true) => sides[i].max(bounds[i]),
            (false, true) => sides[i].min(bounds[i]),
            (true, false) => -1e5,
            (false, false) => 1e5,
        });
        Self {
            sides,
            bounds,
            touched,
            radius,
        }
    }

    fn distance(&self, x: f64, y: f64) -> f64 {
        let [left, top, right, bottom] = self.sides;
        let straight = (x - left).min(right - x).min(y - top).min(bottom - y);
        let [left, top, right, bottom] = self.bounds;
        let radius = self.radius;
        let dx = (x - left).min(right - x);
        let dy = (y - top).min(bottom - y);
        if straight >= radius || dx >= radius || dy >= radius {
            return straight;
        }
        let on_x = self.touched[if x - left < right - x { 0 } else { 2 }];
        let on_y = self.touched[if y - top < bottom - y { 1 } else { 3 }];
        let (mut u, mut v) = (radius - dx, radius - dy);
        match (on_x, on_y) {
            (false, false) => return straight,
            (true, false) => v *= u / radius,
            (false, true) => u *= v / radius,
            (true, true) => {}
        }
        straight.min(radius - crate::js::hypot2(u, v))
    }
}

struct Water {
    big: f64,
    white: bool,
    bloom: f64,
    softness: f64,
    pool: f64,
    granule: f64,
    fade: f64,
    pale_fade: f64,
    tint_depth: f64,
}

impl Water {
    fn new(patch: &Patch, white: bool, vivid: bool) -> Self {
        let Patch {
            unit,
            thickness: thick,
            alpha,
            lightness,
            ..
        } = *patch;
        let threshold = if alpha < 0.95 { 30. } else { 20. };
        Self {
            big: smooth(5. * unit, 40. * unit, thick),
            white,
            bloom: if thick > 40. * unit {
                0.09 + 3.6 * unit / thick
            } else {
                0.19
            },
            softness: (thick * 0.1).clamp(0.7 * unit, 1.5 * unit),
            pool: (thick / (6. * unit)).clamp(0.35, 1.),
            granule: if white {
                0.
            } else {
                ramp(thick / (9. * unit) - 0.35) * unit
            },
            fade: ((thick - threshold * unit) * 0.18).clamp(0., 3. * unit),
            pale_fade: if alpha < 0.8 && lightness > 0.78 {
                (0.5 * thick).min(15. * unit) * ramp((thick - 15. * unit) / (30. * unit))
            } else {
                0.
            },
            tint_depth: if vivid && lightness > 0.4 {
                (0.95 * thick).min(58. * unit)
            } else {
                (0.45 * thick).min(8. * unit)
            },
        }
    }

    fn blooms(&self, swell: f64, drift: f64, light: f64, grain: f64, lower: f64, back: f64) -> f64 {
        // A wash dries in shallow cells. Dark deposits follow a drying front
        // and the backflow of a second, more dilute wash lifts some pigment.
        let motion = self.bloom * (0.78 * drift + 0.75 * swell) + 0.042 * grain;
        let pool = motion - 0.68 * light + 0.15 * lower * self.big - 0.24;
        let mut extra = smooth(-0.014, 0.014, pool) * 0.115;
        let crest = (1. - (pool / 0.029).abs()).max(0.);
        extra += crest * (0.088 + 0.034 * swell);
        if self.big > 0.3 {
            let backflow = 0.52 * back + 0.29 * swell - 0.09 * grain - 0.55;
            let rim = (1. - (backflow * 11.).abs()).max(0.);
            extra += self.big * (0.108 * rim - 0.119 * smooth(0., 0.2, backflow));
        }
        extra
    }
}

// Quantize in the same increments as the colour planes use when soaking pigment.
fn transmission() -> &'static [f32] {
    static PASS: OnceLock<Vec<f32>> = OnceLock::new();
    PASS.get_or_init(|| {
        (0..=4096)
            .map(|i| (-f64::from(i) / 512.).exp() as f32)
            .collect()
    })
}

/// Coverage, depth, relief, paper tooth, drift, bloom, granulation, backrun
/// and the low-frequency field at the edge of the paper.
#[cfg_attr(feature = "wasm", wasm_bindgen::prelude::wasm_bindgen)]
pub fn watercolor_wash(args: &[f64], start: usize, samples: &[f32]) -> Vec<f64> {
    let Some(patch) = Patch::read(args) else {
        return vec![];
    };
    let [
        shift_a,
        shift_b,
        white,
        vivid,
        x,
        y,
        left,
        top,
        right,
        bottom,
        x0,
        y0,
        x1,
        y1,
        edges,
    ] = args[8..]
    else {
        return vec![];
    };
    let bounds = [left, top, right, bottom];
    let frame = Frame::new(bounds, [x0, y0, x1, y1], edges as u8);
    let water = Water::new(&patch, white != 0., vivid != 0.);
    let Patch {
        unit,
        thickness,
        alpha,
        lightness,
        ..
    } = patch;
    let cloud = cloud_texture();
    let pass = transmission();
    let glazed = alpha < 0.95;
    let faint = alpha < 0.5;
    patch.paint(
        start,
        samples,
        |col,
         row,
         [
            inside,
            deep,
            light,
            tooth,
            drift,
            swell,
            grain,
            backrun,
            edge_noise,
        ]| {
            if inside <= 0. {
                return EMPTY;
            }
            let mut dried = 1.;
            let mut edge_depth = deep;
            if edges != 0. {
                let reach = 42. * unit;
                let retreat = (thickness * 0.75)
                    .min(reach * (0.34 * drift + (0.9 * edge_noise + 1.1).max(0.6)));
                let dry = retreat + reach * (0.03 * tooth + 0.035 * grain + 0.12 * swell);
                let margin = frame.distance(x + col as f64, y + row as f64) - dry;
                if margin <= 0. {
                    return EMPTY;
                }
                let softness = unit * (1.5 + 30. * smooth(-0.7, 0.9, 0.7 * drift - 0.5 * swell));
                dried = smooth(0., 1., margin / softness);
                if softness < 7. * unit {
                    edge_depth = edge_depth.min(margin);
                }
            }

            let fade = water
                .pale_fade
                .max(water.fade * smooth(0.35, 1.25, drift + 0.25 * swell));
            let softened = |depth: f64| smooth(0., 1., (depth + 0.5) / fade);
            let on_sheet = inside * dried * if fade > 1. { softened(deep) } else { 1. };
            let mut deposit = if faint {
                EMPTY
            } else {
                [
                    alpha * on_sheet,
                    on_sheet * if glazed { 0.86 } else { 1. },
                    0.,
                    0.,
                ]
            };
            let spread = water.granule * (0.75 * swell + 0.25 * grain - 0.35)
                + water.pool * unit * 0.22 * (0.8 * tooth + grain);
            let ragged = if spread < 0. {
                0.4 * spread
            } else {
                water.granule.min(spread)
            };
            let depth = deep - ragged;
            let mut coverage = if fade > 1. {
                softened(depth)
            } else {
                ramp(depth + 0.5)
            };
            if coverage <= 0. {
                return deposit;
            }
            if deep < 1. {
                coverage = coverage.min(inside);
            }
            coverage *= dried;

            let lower = row as f64 / patch.height as f64 - 0.5;
            let mut density = if water.white {
                0.1 + (-1.5 * light).max(0.) + 0.1 * lower.max(0.)
            } else {
                0.726 - 0.14 * light
                    + 0.02 * grain
                    + drift * (0.038 + 0.029 * water.big)
                    + 0.091 * water.big * lower
            };
            let steps = (edge_depth - ragged) / water.softness;
            if steps < 7. {
                let attenuation = if fade > 1. {
                    (1. - fade / (3. * unit)).max(0.)
                } else {
                    1.
                };
                let through = f64::from(pass[(steps * 512.) as usize]);
                density += (through * water.pool * (0.26 + 0.17 * swell) * attenuation).max(0.);
            }
            if !water.white && thickness > 6. * unit {
                density += water.blooms(swell, drift, light, grain, lower, backrun);
            }
            density -= tooth * (0.5 + 0.5 * water.big) * (0.021 + 0.039 * lightness);
            let glint = 2. * light + 0.42 * tooth;
            if glint > 0.9 && light > 0.02 && water.big > 0.2 && !faint && lightness < 0.8 {
                let scatter = 0.62
                    * sample_noise(
                        cloud,
                        shift_b + 0.5 * (col as f64 + patch.paper_x) / unit,
                        shift_a + 3.1 * (row as f64 + patch.paper_y) / unit,
                    );
                coverage *= 1. - 0.8 * smooth(3.05, 3.3, glint + scatter);
            }
            if !water.white {
                density = density.max(0.2);
            }
            if faint {
                let tint = ramp(coverage * smooth(0., water.tint_depth, deep + 0.5));
                return [
                    ramp(tint * alpha * (0.55 + 0.55 * density)),
                    tint * 0.8,
                    0.,
                    0.,
                ];
            }
            deposit[2] = density * coverage * if glazed { 0.5 + 0.5 * alpha } else { 1. };
            deposit[3] = ramp(0.5 + 0.34 * swell);
            deposit
        },
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    const MARKER: [f64; 12] = [8., 2., 1., 8., 1., 0.5, 1., 2., 43., 1., 0., 0.];
    const WATER: [f64; 23] = [
        4., 4., 1., 14., 1., 0.5, 8., 13., 14., 12., 0., 0., 0., 0., 0., 0., 4., 4., 0., 0., 4.,
        4., 0.,
    ];
    const SAMPLE: [f32; 9] = [1., 4., 0., 0., 0., 0., 0., 0., 0.];

    #[test]
    fn marker_stays_in_its_mask_until_ink_reaches_the_edge() {
        let blank = [0., 0., 0., 0., 0., 0., 1., 0.];
        assert_eq!(marker_wash(&MARKER, 0, &blank), EMPTY);
        let wet = [0., 0., 0., 0., 0., 1., 1., 0.];
        assert_eq!(marker_wash(&MARKER, 0, &wet), EMPTY);
        let mut bleed = MARKER;
        bleed[11] = 1.;
        let ink = marker_wash(&bleed, 0, &wet);
        assert_eq!(ink[0], 0.);
        assert!(ink[1] > 0. && ink[2] > 0.);
    }

    #[test]
    fn a_pale_marker_tints_the_paper_without_extra_density() {
        let mut args = MARKER;
        args[4] = 0.4;
        args[5] = 0.9;
        let tint = marker_wash(&args, 0, &[1., 9., 0., 0., 0., 0., 0., 0.]);
        assert!((tint[0] - 0.42).abs() < 1e-9);
        assert_eq!(tint[1..], [0.; 3]);
    }

    #[test]
    fn watercolor_dries_back_only_from_sides_the_shape_touches() {
        let mut args = WATER;
        args[22] = 1.;
        assert_eq!(watercolor_wash(&args, 0, &SAMPLE), EMPTY);
        let middle = watercolor_wash(&WATER, 0, &SAMPLE);
        assert_eq!(middle[0..2], [1., 1.]);
        assert!(middle[2] > 0.);
        assert_eq!(middle[3], 0.5);
    }

    #[test]
    fn a_wash_keeps_the_same_grain_and_depth_across_a_split_row() {
        let field = SAMPLE.repeat(16);
        let whole = watercolor_wash(&WATER, 0, &field);
        let mut parts = watercolor_wash(&WATER, 0, &field[..7 * 9]);
        parts.extend(watercolor_wash(&WATER, 7, &field[7 * 9..]));
        assert_eq!(parts, whole);
        assert!(whole[2] < whole[62]);
    }

    #[test]
    fn truncated_spans_and_invalid_patch_bounds_are_rejected() {
        assert!(watercolor_wash(&WATER, 16, &SAMPLE).is_empty());
        assert!(watercolor_wash(&WATER, 0, &SAMPLE[1..]).is_empty());
        assert!(marker_wash(&MARKER[..9], 0, &[0.; 8]).is_empty());
        let mut invalid = WATER;
        invalid[0] = 0.;
        assert!(watercolor_wash(&invalid, 0, &SAMPLE).is_empty());
    }
}
