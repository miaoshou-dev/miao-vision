//! A trail of impressions from a slanted stick of wax, a felt nib or a wet tuft.
//! Keep the outline, pressure and return visits separate until the paper is shaded.
//! Coordinates for every sample are stroke-local, including partial redraws.

use crate::trajectory::{MAX_VERTICES, STRIDE};
use std::array;
use std::sync::OnceLock;

const PENCIL: u8 = 0;
const MARKER: u8 = 1;
const WASH: u8 = 2;
const PAPER: usize = 256;
static FIBRES: OnceLock<Vec<f32>> = OnceLock::new();

/// A small, wrapping height field. Interpolate before combining frequencies
/// to keep the tooth in the same place at every zoom.
fn fibres() -> &'static [f32] {
    FIBRES.get_or_init(|| {
        let mut state = 0x7fac24d1u32;
        (0..PAPER * PAPER)
            .map(|_| {
                state ^= state << 13;
                state ^= state >> 17;
                state ^= state << 5;
                (state as i32 as f32) / 2147483648.
            })
            .collect()
    })
}
#[cfg_attr(feature = "wasm", wasm_bindgen::prelude::wasm_bindgen)]
pub fn prepare_nibs() {
    fibres();
}

fn grain(x: f32, y: f32) -> f32 {
    let map = fibres();
    let (l, t) = (x.floor(), y.floor());
    let (u, v) = (x - l, y - t);
    let a = l as i32 as usize & (PAPER - 1);
    let b = (a + 1) & (PAPER - 1);
    let i = (t as i32 as usize & (PAPER - 1)) * PAPER;
    let j = (i + PAPER) & (PAPER * PAPER - 1);
    let p = map[i + a] + (map[i + b] - map[i + a]) * u;
    let q = map[j + a] + (map[j + b] - map[j + a]) * u;
    p + (q - p) * v
}

fn smooth(x: f32) -> f32 {
    let x = x.clamp(0., 1.);
    x * x * (3. - 2. * x)
}

#[derive(Clone, Copy)]
struct Nib {
    kind: u8,
    size: f32,
    scale: f32,
    pen: bool,
    dark: bool,
    edit: bool,
    fine: bool,
    mop: bool,
    opaque: bool,
    rgb: [f32; 3],
    strength: f32,
    salt: [f32; 2],
}

/// An impression in the coordinate system of the pixel patch.
#[derive(Clone, Copy)]
struct Stamp {
    x: f32,
    y: f32,
    perpendicular: [f32; 2],
    major: f32,
    minor: f32,
    round: f32,
    cos: f32,
    sin: f32,
    pressure: f32,
    travel: f32,
    edge: f32,
    pool: f32,
    tone: f32,
}
#[derive(Clone, Copy)]
struct Cell {
    depth: f32,
    pressure: f32,
    tone: f32,
    pool: f32,
    streak: f32,
    first: f32,
    overlap: f32,
}
impl Cell {
    const EMPTY: Self = Self {
        depth: f32::NEG_INFINITY,
        pressure: 0.,
        tone: 0.,
        pool: 0.,
        streak: 0.,
        first: -1.,
        overlap: 0.,
    };
}

impl Nib {
    fn read(params: &[f64]) -> Option<Self> {
        let &[scale, size, kind, seed, r, g, b, dark, pen, edit, fine, mop] = params else {
            return None;
        };
        if !params.iter().all(|v| v.is_finite())
            || !(0. ..=WASH as f64).contains(&kind)
            || kind.fract() != 0.
            || !(1e-12..=1e6).contains(&scale)
            || !(0. ..=1e6).contains(&size)
            || size == 0.
        {
            return None;
        }
        let id = (seed as u32).wrapping_mul(2654435761);
        let mut rgb = [r as f32, g as f32, b as f32];
        let opaque = kind as u8 == MARKER
            && fine == 0.
            && (dark != 0. || edit != 0.)
            && rgb.iter().all(|v| *v > 219.);
        let mut strength = 1.;
        if kind as u8 == WASH {
            // Separate pigment from the paper. A pale tint uses less dye, not
            // the same amount of a more opaque white mixture.
            if dark != 0. {
                rgb = rgb.map(|v| 255. - v);
            }
            let low = rgb.iter().copied().fold(255., f32::min);
            let high = rgb.iter().copied().fold(0., f32::max);
            let white = (255. - low).max(1.);
            strength = 0.708 * (1. - (low / 255.).sqrt()) + 0.036 * (high - low) / 255.;
            if fine != 0. {
                strength = (strength * 1.39).min(0.95);
            }
            rgb = rgb.map(|v| {
                let shade = (v - low) / white;
                let saturation = (high - low) / white;
                (255. * shade.powf(0.65)
                    + (shade - 0.35 * saturation).max(0.) * (1. - saturation) * 67.)
                    .min(255.)
            });
        }
        Some(Self {
            kind: kind as u8,
            scale: scale as f32,
            size: size as f32,
            pen: pen != 0.,
            dark: dark != 0.,
            edit: edit != 0.,
            fine: fine != 0.,
            mop: mop != 0.,
            opaque,
            rgb,
            strength,
            salt: [(id >> 16) as f32 / 256., (id & 65535) as f32 / 256.],
        })
    }

    fn stamp(&self, point: &[f64], total: f32, x: f32, y: f32) -> Stamp {
        let [_, _, force, speed, tx, ty, angle, travel] = array::from_fn(|i| point[i] as f32);
        let degrees = tx.hypot(ty);
        let tilt = (degrees / 90.).min(1.);
        let left = (total - travel).max(0.);
        let d = self.size.max(0.65);
        let u = travel / d;
        let end = left / d;
        let pause = 1. - smooth(travel.min(left) / (0.40 * d));
        let [sx, sy] = self.salt;
        let jitter = grain(sx + u * 0.55, sy);
        let touch = if self.pen { force } else { 0.5 };
        let mut stamp = Stamp {
            x,
            y,
            perpendicular: [0., 1.],
            major: 0.,
            minor: 0.,
            round: 0.,
            cos: 0.5646425,
            sin: 0.8253356,
            pressure: touch,
            travel,
            edge: 0.,
            pool: pause,
            tone: 1.,
        };
        match self.kind {
            PENCIL => {
                let wear = grain(sx + u * 0.19, sy + 1.);
                let tap = total < d * 0.38;
                let width = if self.pen {
                    0.5 + 0.47 * touch.sqrt() + 0.02 * tilt
                } else {
                    0.91 + 0.11 * wear
                };
                let size = d * width * (1. + jitter * 0.055);
                stamp.major = 0.486 * size;
                stamp.minor = 0.217 * size;
                stamp.round = 0.12 * size;
                stamp.edge = (0.088 * d).max(0.75);
                // A tilted stick can shade with its side. The projected length
                // grows along the tilt axis, spreading the wax more thinly.
                let side = if self.pen && degrees > 46. {
                    let x = tx.clamp(-89., 89.).to_radians().tan();
                    let y = ty.clamp(-89., 89.).to_radians().tan();
                    let flat = x.hypot(y).atan().to_degrees();
                    let lay = smooth((flat - 48.) / 25.);
                    stamp.orient(tx, ty, smooth((flat - 48.) / 9.));
                    stamp.major += d * 1.08 * lay;
                    stamp.minor += d * 0.11 * lay;
                    stamp.round += d * 0.065 * lay;
                    lay
                } else {
                    0.
                };
                let entrance = 0.76 + 0.24 * smooth(u / 0.95);
                let tail = 0.64 + 0.36 * smooth(end / 1.45);
                let density = if self.pen {
                    0.91 * touch / (touch + 0.15) * smooth(touch / 0.15)
                } else {
                    0.80 + 0.03 * wear
                };
                stamp.tone = density
                    * (if tap { 1. } else { entrance * tail })
                    * (if self.edit { 0.93 } else { 1. })
                    * (1. - 0.46 * side);
            }
            MARKER if self.fine || self.opaque => {
                // The pointed end releases the last paint along the motion of the hand.
                let pressure = if self.pen {
                    0.56 + 0.72 * touch + tilt * 0.1
                } else {
                    1.
                };
                let tip = if self.fine && total > d * 3. {
                    (0.18 + 0.82 * smooth(end / 2.15)) * (1. + 0.18 * (1. - smooth(u / 2.)))
                } else {
                    1.
                };
                let radius = d * 0.51 * pressure * tip * (1. + 0.039 * jitter);
                stamp.major = radius;
                stamp.minor = radius;
                stamp.round = radius;
                stamp.pressure = 1.;
                stamp.tone = 0.5 + 0.2 * jitter;
                stamp.edge = (d * 0.035).max(0.64);
            }
            MARKER => {
                let tap = total < d * 0.38;
                if self.pen {
                    (stamp.sin, stamp.cos) = angle.sin_cos();
                }

                let width = if tap {
                    1.046
                } else if self.pen {
                    0.902 + 0.046 * touch
                } else {
                    0.894 - 0.010 * (speed - 0.55).clamp(-0.4, 1.4)
                };
                let size = d * (width + jitter * 0.023 + pause * 0.03);
                stamp.major = 0.515 * size;
                stamp.minor = (if tap || !self.pen { 0.24 } else { 0.182 }) * size;
                stamp.round = 0.079 * size;
                stamp.edge = (0.022 * d).clamp(0.62, 1.9);
                stamp.tone = if tap { 1.8 } else { 0.5 + jitter * 0.2 };
                if !tap {
                    let lift = if self.pen {
                        0.
                    } else {
                        smooth((speed - 1.1) / 1.1) * (1. - smooth(end / 3.))
                    };
                    stamp.pressure = 1. - 0.55 * lift;
                    stamp.major *= 1. - 0.24 * lift;
                } else {
                    stamp.pressure = 1.
                }
            }
            _ => {
                let tap = total < d * 0.38;
                let flow = if self.pen {
                    (0.13
                        + 0.98 * touch
                        + 0.51 * smooth((degrees - 14.) / 51.) * (1.2 - 0.49 * touch))
                        * smooth(touch / 0.09)
                } else {
                    0.58 + 0.56 / (1. + (speed / 0.57).powf(1.7))
                };
                let release = if self.pen {
                    smooth(touch * 1.4)
                } else {
                    1. - smooth((speed - 0.2) / 0.92)
                };
                let attack = (0.38 + 0.62 * smooth(u / 1.3)).sqrt();
                let lift = 1. - (1. - release) * 0.4 * (1. - smooth(end / 1.5));
                let radius = if self.mop {
                    d * 0.523 * (0.95 + 0.10 * touch + 0.09 * jitter)
                } else if self.fine {
                    d * 0.54 * (0.78 + 0.33 * touch) * (0.91 + 0.09 * jitter + 0.09 * attack)
                } else {
                    d * 0.5 * flow * attack * lift * (1. + jitter * 0.06)
                };
                stamp.major = if tap { d * 0.535 } else { radius.max(0.5) };
                stamp.minor = stamp.major;
                stamp.round = stamp.major;
                stamp.edge = (0.044 * d).max(0.83);
                let pool = if tap {
                    0.53
                } else {
                    (1. - smooth(end / 0.98))
                        * if self.pen {
                            smooth(touch)
                        } else {
                            0.6 * (1. - smooth(speed * 2.3))
                        }
                };
                stamp.pool = if self.mop {
                    0.15 * pool
                } else {
                    pool.min(0.93)
                };
                let speed_loss = smooth((speed - 0.65) / 2.0);
                let dry = 1. - (0.22 + speed_loss * 0.42) * smooth(u / 12.);
                stamp.tone = (1.11 - 0.15 * speed_loss)
                    * dry
                    * (1. + 0.06 * jitter)
                    * (if self.pen {
                        smooth(touch / 0.06) * (1.04 - 0.19 * smooth((degrees - 50.) / 23.))
                    } else {
                        1.
                    });
            }
        }
        stamp
    }
}

impl Stamp {
    fn orient(&mut self, x: f32, y: f32, blend: f32) {
        if blend <= 0. {
            return;
        }
        let length = x.hypot(y);
        if length <= 0. {
            return;
        }
        // Both directions describe the same axis. Take the shorter rotation.
        let k = if self.cos * x + self.sin * y < 0. {
            -blend / length
        } else {
            blend / length
        };
        let u = self.cos * (1. - blend) + x * k;
        let v = self.sin * (1. - blend) + y * k;
        let norm = u.hypot(v);
        self.cos = u / norm;
        self.sin = v / norm;
    }

    fn lay(&self, cells: &mut [Cell], w: usize, h: usize, nib: Nib) {
        // Project the rounded box onto each axis before walking its rows.
        let pad = self.round + self.edge + 0.5;
        let a = self.major - self.round;
        let b = self.minor - self.round;
        let (rx, ry) = if nib.kind == WASH {
            (self.major + self.edge + 0.5, self.major + self.edge + 0.5)
        } else {
            (
                self.cos.abs() * a + self.sin.abs() * b + pad,
                self.sin.abs() * a + self.cos.abs() * b + pad,
            )
        };
        let x0 = (self.x - rx).floor() as usize;
        let x1 = ((self.x + rx).ceil() as usize).min(w);
        let y0 = (self.y - ry).floor() as usize;
        let y1 = ((self.y + ry).ceil() as usize).min(h);
        if x1 <= x0 || y1 <= y0 {
            return;
        }
        for y in y0..y1 {
            let dy = y as f32 + 0.5 - self.y;
            for x in x0..x1 {
                let dx = x as f32 + 0.5 - self.x;
                let along = dx * self.cos + dy * self.sin;
                let depth = if nib.kind == WASH {
                    self.major - (dx * dx + dy * dy).sqrt()
                } else {
                    let a = along.abs() - (self.major - self.round);
                    let b = (dx * self.sin - dy * self.cos).abs() - (self.minor - self.round);
                    let distance = if a > 0. && b > 0. {
                        (a * a + b * b).sqrt()
                    } else {
                        a.max(b)
                    };
                    self.round - distance
                } / self.edge;
                if depth < -1.0 {
                    continue;
                }
                let cell = &mut cells[y * w + x];
                if cell.first < 0. {
                    cell.first = self.travel;
                }
                if depth > 0. && self.travel - cell.first > nib.size * 1.6 {
                    cell.overlap = cell.overlap.max(depth.min(1.));
                }
                cell.pool = cell.pool.max(self.pool * smooth(depth + 0.4));
                if depth > cell.depth {
                    cell.depth = depth;
                    cell.pressure = self.pressure;
                    cell.tone = self.tone;
                    cell.streak = (dx * self.perpendicular[0] + dy * self.perpendicular[1])
                        / nib.size.max(1.);
                }
            }
        }
    }
}

impl Nib {
    fn color(&self, c: Cell, x: f32, y: f32) -> ([f32; 3], f32) {
        let [sx, sy] = self.salt;
        let fine = grain(sx + x * 0.97 + y * 0.23, sy + y * 1.16 - x * 0.15);
        let fibre = grain(sx + x * 0.37 - y * 0.15, sy + y * 0.65 + x * 0.12);
        match self.kind {
            PENCIL => {
                let tooth = grain(sx + x * 0.36 + y * 0.2, sy + y * 0.45 - x * 0.21);
                let wax = grain(sy + c.streak * 8., sx + x * 0.014 + y * 0.013);
                let haze = grain(sx + x * 0.037 - y * 0.02, sy + y * 0.054);
                // Fine fibres break the side of a wax mark into long streaks.
                let weave = grain(sx + 0.13 * x + 0.19 * y, sy - 0.12 * x + 0.17 * y);
                let streak = grain(sx + c.streak * 10. + 0.13 * weave, sy + 0.005 * (x + y));
                let speckle = 0.14 * fine
                    + 0.31 * tooth
                    + 0.31 * fibre
                    + 0.19 * weave
                    + 0.12 * haze
                    + 0.23 * streak;
                let exposure = smooth(0.54 + c.depth * 0.47 + speckle * 1.22);
                let white = if self.dark { 211. } else { 255. };
                let base =
                    0.174 + speckle * 0.49 + 0.115 * wax - 0.095 * c.pressure - 0.10 * c.overlap;
                let rgb = self
                    .rgb
                    .map(|ch| (ch + (white - ch) * base.clamp(0., 0.6)).min(241.));
                let alpha = c.tone * (1. - speckle * 0.50 - 0.102 * wax) + 0.12 * c.overlap;
                (rgb, alpha.clamp(0., 0.91) * exposure)
            }
            MARKER => {
                let f = grain(sx + c.streak * 7., sy + (x + y) * 0.017);
                let edge = smooth(0.5 + c.depth * 0.65 + fibre * 0.25);
                let shadow = 0.08 + 0.31 * c.pool + 0.48 * c.overlap;
                let ink = 8.6 * f + 3.2 * fine + 4.3 * fibre + 21. * (c.tone - 0.5);
                if self.opaque {
                    let color =
                        array::from_fn(|i| self.rgb[i] * (0.985 - 0.012 * i as f32) - 1.9 * f);
                    (color, edge * (0.938 + 0.022 * fibre + 0.018 * c.pool))
                } else if self.fine {
                    (self.rgb.map(|v| v - ink * 0.52), edge)
                } else if self.dark || self.edit {
                    (
                        self.rgb.map(|v| v - 0.44 * ink),
                        edge * (0.89 + 0.06 * c.overlap) * c.pressure,
                    )
                } else {
                    // A felt stroke never reaches absolute black. Leave the
                    // paper visible even in very bright, lightly coloured ink.
                    let color = array::from_fn(|i| {
                        let v = self.rgb[i].clamp(30., 254.);
                        let density = v * (1. - v / 255.);
                        let tint = ((255. - v) / 88.).min(1.);
                        let light =
                            v * (0.019 + 0.007 * i as f32) * ((255. - v) / 20.).min(1.).sqrt();
                        (v - density * shadow + light - ink * tint).min(254.)
                    });
                    (color, edge * c.pressure)
                }
            }
            _ => {
                let p = grain(sx + x * 0.085, sy + y * 0.088);
                let q = grain(sy + x * 0.21, sx + y * 0.20);
                let band = (c.depth + 0.53 * fine + 0.36 * q + 0.43 * p).max(-1.);
                let edge = smooth(0.49 + 0.78 * band);
                let tide = (1. - (band - 1.0).abs() / 0.91).max(0.);
                let fog = grain(sy + x * 0.030 + y * 0.02, sx + y * 0.04 - x * 0.015);
                let fall = 0.54 * p + 0.32 * q + 0.68 * fog + 0.1 * fine;
                let front = (1. - (fall - 0.09).abs() * 10.).max(0.);
                let ridge = if fall > 0.1 { 0.031 } else { 0. };
                let wetness = 0.5 + 0.53 * fog - 0.27 * p;
                let mottling =
                    0.082 * fall + wetness * (0.07 * fibre + 0.04 * fine) + 0.041 * front + ridge;

                let bound = (2.7 * self.strength).min(1.) * (self.size / 10.).clamp(0.6, 1.);
                let deposit = 0.30 * tide * (0.7 + fog * 0.53) + 0.46 * c.pool + 0.08 * c.overlap;
                let stain = (mottling + deposit) * bound * smooth(c.pressure / 0.055);
                let darkness = (stain * 0.18).max(-0.05);
                let rgb = self.rgb.map(|v| {
                    let adjusted = (v * (1. - darkness)
                        - (c.pool * 62. + tide * 22.) * (1. - v / 255.))
                        .clamp(0., 255.);
                    if self.dark { 255. - adjusted } else { adjusted }
                });
                (rgb, (self.strength * c.tone + stain).clamp(0., 0.98) * edge)
            }
        }
    }
}

/// The patch is [x, y, width, height]. The nib carries its scale, diameter, medium,
/// seed, RGB and flags for dark paper, pen, drawing edit, fine tip and mop.
#[cfg_attr(feature = "wasm", wasm_bindgen::prelude::wasm_bindgen)]
pub fn paint_nib(path: &[f64], patch: &[f64], settings: &[f64]) -> Vec<u8> {
    let Some(nib) = Nib::read(settings) else {
        return vec![];
    };
    let &[x, y, width, height] = patch else {
        return vec![];
    };
    if ![width, height]
        .iter()
        .all(|&v| (1. ..=256.).contains(&v) && v.fract() == 0.)
        || !x.is_finite()
        || !y.is_finite()
        || !path.iter().all(|v| v.is_finite())
        || path.is_empty()
        || path.len() > MAX_VERTICES * STRIDE
        || !path.len().is_multiple_of(STRIDE)
    {
        return vec![];
    }
    let (w, h) = (width as usize, height as usize);
    let total = path[path.len() - 1] as f32;
    // Leave empty tiles allocation-free until the first dab touches them.
    let mut cells = Vec::new();
    let bound = f64::from(nib.size * 1.87 + 3.);
    let count = path.len() / STRIDE;
    for (i, point) in path.chunks_exact(STRIDE).enumerate() {
        let px = point[0] - x;
        let py = point[1] - y;
        if px < -bound || py < -bound || px > width + bound || py > height + bound {
            continue;
        }
        if cells.is_empty() {
            cells.resize(w * h, Cell::EMPTY);
        }
        // Subpixel placement is independent of the tile clipping this pass.
        let quantize = |pos: f64| ((pos * 1024.).round() / 1024.) as f32;
        let mut stamp = nib.stamp(point, total, quantize(px), quantize(py));
        if count > 1 {
            let prev = &path[i.saturating_sub(1) * STRIDE..];
            let next = &path[(i + 1).min(count - 1) * STRIDE..];
            let dx = (next[0] - prev[0]) as f32;
            let dy = (next[1] - prev[1]) as f32;
            let len = (dx * dx + dy * dy).sqrt().max(0.001);
            if len > 0.001 {
                stamp.perpendicular = [-dy / len, dx / len];
            }
            if nib.kind == WASH && !nib.mop && (i == 0 || i + 1 == count) && total > nib.size * 0.38
            {
                // Pull a wet tuft to a point beyond its centre; retain a rounded
                // reservoir where a pen comes to rest under pressure.
                let force = if nib.pen { point[2] as f32 } else { 0.5 };
                let extend = if i == 0 {
                    -0.36
                } else {
                    0.69 + 0.11 * point[3] as f32
                };
                let pull = extend * nib.size * (if nib.pen { 1. - smooth(force) } else { 1. });
                if pull.abs() > stamp.major {
                    let n = 12;
                    for j in 1..=n {
                        let mut tip = stamp;
                        let t = j as f32 / n as f32;
                        tip.x += quantize(f64::from(t * pull * dx / len));
                        tip.y += quantize(f64::from(t * pull * dy / len));
                        tip.major *= (1. - t * t).max(0.);
                        tip.pool = 0.;
                        tip.lay(&mut cells, w, h, nib);
                    }
                }
            }
        }
        stamp.lay(&mut cells, w, h, nib);
    }
    let mut rgba = vec![0; w * h * 4];
    let (left, top) = (x - path[0], y - path[1]);
    for (i, c) in cells.iter().enumerate() {
        if c.depth == f32::NEG_INFINITY {
            continue;
        }
        let u = (left + (i % w) as f64) as f32 / nib.scale;
        let v = (top + (i / w) as f64) as f32 / nib.scale;
        let (rgb, alpha) = nib.color(*c, u, v);
        let a = (alpha * 255.).round() as u8;
        if a == 0 {
            continue;
        }
        for channel in 0..3 {
            rgba[4 * i + channel] = rgb[channel].round() as u8;
        }
        rgba[4 * i + 3] = a;
    }
    rgba
}

#[cfg(test)]
mod tests {
    use super::*;

    const SETUP: [f64; 12] = [1., 24., 1., 374., 32., 118., 192., 0., 1., 0., 0., 0.];
    const TAP: [f64; STRIDE] = [20., 20., 0.6, 0., 0., 0., 0.9, 0.];

    #[test]
    fn refuses_invalid_tiles_and_incomplete_contacts() {
        for size in [0., 257., f64::NAN, f64::INFINITY] {
            assert!(paint_nib(&TAP, &[0., 0., size, 32.], &SETUP).is_empty());
        }
        assert!(paint_nib(&TAP[..5], &[0., 0., 32., 32.], &SETUP).is_empty());
        assert!(paint_nib(&TAP, &[0., 0., 32., 32.], &SETUP[..10]).is_empty());
    }

    #[test]
    fn a_wet_edge_collects_ink_and_dry_paper_stays_clear() {
        let mut settings = SETUP;
        settings[2] = 2.;
        let pixels = paint_nib(&TAP, &[0., 0., 40., 40.], &settings);
        assert_eq!(pixels.len(), 6400);
        assert_eq!(&pixels[..4], &[0, 0, 0, 0]);
        let alpha = |x: usize| pixels[(20 * 40 + x) * 4 + 3];
        let interior = (16..24).map(alpha).map(u32::from).sum::<u32>() / 8;
        assert!(interior > 50);
        let ring = (7..11).map(alpha).max().unwrap();
        assert!(u32::from(ring) > interior, "rim {ring}, centre {interior}");
    }

    #[test]
    fn identical_hits_differ_from_a_later_pass() {
        let tile = [0., 0., 40., 40.];
        let once = paint_nib(&TAP, &tile, &SETUP);
        let mut pair = TAP.repeat(2);
        assert!(once == paint_nib(&pair, &tile, &SETUP));
        pair[2 * STRIDE - 1] = 180.;
        let twice = paint_nib(&pair, &tile, &SETUP);
        let green = 4 * (20 * 40 + 20) + 1;
        assert!(twice[green] < once[green]);
    }

    #[test]
    fn a_shift_of_the_tile_does_not_move_the_paper() {
        for kind in [PENCIL, MARKER, WASH] {
            let mut params = SETUP;
            params[2] = f64::from(kind);
            let mark = [
                20.25, 13.187, 0.52, 0.61, 10., 12., 1.1, 0., 22.07, 16.4, 0.62, 0.58, 39., -29.,
                1.16, 3.69,
            ];
            let whole = paint_nib(&mark, &[-4., -2., 54., 48.], &params);
            let part = paint_nib(&mark, &[9., 10., 12., 24.], &params);
            for (i, row) in part.chunks_exact(48).enumerate() {
                let at = 4 * ((i + 12) * 54 + 13);
                assert_eq!(row, &whole[at..at + 48]);
            }
        }
    }
}
