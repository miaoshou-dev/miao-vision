//! Scan a variable-width stroke into the pigment and coverage planes.
//! Only the rows under the nib cross the worker boundary. A run can revisit
//! a pixel, so all its segments paint in path order into the same row.

use crate::js::hypot2;
#[cfg(feature = "wasm")]
use wasm_bindgen::prelude::wasm_bindgen;

const HAIR_SIDE: usize = 256;
const PAPER_SIDE: usize = 512;

// Texture addressing truncates toward zero before wrapping, even for negative coordinates.
#[inline]
fn wrap(value: f64, side: usize) -> usize {
    let cell = if value.abs() < 2147483648.0 {
        value
    } else {
        value % side as f64
    };
    cell as i32 as usize & (side - 1)
}

#[inline]
pub(crate) fn texture_at(texture: &[f32], x: f64, y: f64) -> f64 {
    let index = wrap(y, PAPER_SIDE) * PAPER_SIDE + wrap(x, PAPER_SIDE);
    texture.get(index).copied().unwrap_or_default() as f64
}

#[derive(Clone, Copy, Default)]
struct Nib {
    half: f64,
    additive: bool,
    colour: f64,
    strength: f64,
    soft: f64,
    hairs: f64,
    across: f64,
    along: f64,
    dry: f64,
    tooth: f64,
    taper: f64,
    vary: f64,
    pace: f64,
    shaded: f64,
    grain_x: f64,
    grain_y: f64,
    salt_x: f64,
    salt_y: f64,
}

fn wave(at: f64) -> f64 {
    let t = at - at.floor();
    let height = 2.0 * t.min(1.0 - t);
    height * height * (3.0 - 2.0 * height) * 2.0 - 1.0
}

type Point = [f64; 2];

struct Section {
    center: Point,
    half: f64,
    left: Point,
    right: Point,
}

impl Nib {
    fn read(settings: &[f64], seed: u32) -> Option<Self> {
        let &[
            half,
            adds,
            colour,
            strength,
            soft,
            hairs,
            across,
            along,
            dry,
            tooth,
            taper,
            vary,
            pace,
            shaded,
            grain_x,
            grain_y,
        ] = settings
        else {
            return None;
        };
        if half <= 0.0 || !settings.iter().all(|n| n.is_finite()) {
            return None;
        }
        Some(Self {
            half,
            additive: adds != 0.0,
            colour,
            strength,
            soft,
            hairs,
            across,
            along,
            dry,
            tooth,
            taper,
            vary,
            pace,
            shaded,
            grain_x,
            grain_y,
            salt_x: (seed & 255) as f64,
            salt_y: ((seed >> 8) & 255) as f64,
        })
    }

    fn section(
        self,
        center: Point,
        normal: Point,
        distance: f64,
        total: f64,
        pressure: f64,
    ) -> Section {
        let mut width = 1.0;
        if self.taper > 0.0 {
            if distance < self.taper {
                width = (distance / self.taper).sqrt() * 0.85 + 0.15;
            }
            if total - distance < self.taper {
                width *= ((total - distance).max(0.0) / self.taper).sqrt() * 0.9 + 0.1;
            }
        }
        if self.vary > 0.0 {
            let phase = distance * self.pace;
            width *= 1.0
                + self.vary
                    * (0.6 * wave(phase + self.salt_x * 0.37)
                        + 0.4 * wave(phase * 2.3 + self.salt_y * 0.61));
        }
        let light = 1.0 + self.shaded * (normal[0] * 0.55 + normal[1] * 0.83);
        let half = self.half * (width * light).max(0.12) * pressure;
        let reach = half + (0.5 + self.soft / 2.0);
        let [dx, dy] = normal.map(|n| n * reach);
        let [x, y] = center;
        Section {
            center,
            half,
            left: [x + dx, y + dy],
            right: [x - dx, y - dy],
        }
    }
}

struct Segment {
    from: Point,
    unit: Point,
    length: f64,
    travelled: f64,
    start_half: f64,
    delta_half: f64,
    corners: [Point; 4],
}

impl Segment {
    // Half-open edge crossings keep a shared seam on exactly one side.
    fn crossing(&self, y: f64) -> (f64, f64) {
        let (mut left, mut right) = (f64::INFINITY, f64::NEG_INFINITY);
        for i in 0..4 {
            let [x0, y0] = self.corners[i];
            let [x1, y1] = self.corners[(i + 1) % 4];
            if (y0 <= y) != (y1 <= y) {
                let x = x0 + (y - y0) / (y1 - y0) * (x1 - x0);
                left = left.min(x);
                right = right.max(x);
            }
        }
        (left, right)
    }
}

#[derive(Clone, Copy, Default)]
struct Row {
    left: usize,
    end: usize,
    offset: usize,
}

#[derive(Default)]
struct Scan {
    x: f64,
    y: f64,
    width: usize,
    height: usize,
    total: f64,
    pixels: usize,
    nib: Nib,
    rows: Vec<Row>,
    segments: Vec<Segment>,
}

impl Scan {
    // Call back once per covered row. Work is measured against the full patch,
    // regardless of how the affected pixels will be packed for transfer.
    fn visit(&self, segment: &Segment, mut visit: impl FnMut(usize, usize, usize)) -> usize {
        let mut top = f64::INFINITY;
        let mut bottom = f64::NEG_INFINITY;
        let mut outside_left = true;
        let mut outside_right = true;
        for [x, y] in segment.corners {
            outside_left &= x < self.x;
            outside_right &= x > self.x + self.width as f64;
            top = top.min(y);
            bottom = bottom.max(y);
        }
        if outside_left || outside_right {
            return 8;
        }
        let first = ((top - 0.5).ceil() - self.y) as usize;
        let end = self
            .height
            .min(((bottom - 0.5).floor() + 1.0 - self.y) as usize);
        let mut work = 0;
        for row in first..end {
            let (a, b) = segment.crossing(self.y + row as f64 + 0.5);
            let left = ((a - 0.5).ceil() - self.x) as usize;
            let right = self.width.min(((b - 0.5).ceil() - self.x) as usize);
            work += 8;
            if right > left {
                visit(row, left, right);
                work += right - left;
            }
        }
        work
    }

    fn ranges(&mut self, most: f64) -> Vec<u32> {
        // A small tile already fits in the transfer buffer. Avoid a second
        // intersection pass on the live drawing path.
        let size = self.width * self.height;
        let direct = size <= 16384;
        let mut rows = std::mem::take(&mut self.rows);
        rows.clear();
        rows.resize(
            self.height,
            Row {
                left: self.width,
                ..Row::default()
            },
        );
        if direct {
            for row in &mut rows {
                row.left = 0;
                row.end = self.width;
            }
        } else {
            let mut work = 0;
            let mut used = 0;
            for segment in &self.segments {
                if work as f64 >= most {
                    break;
                }
                work += self.visit(segment, |y, left, end| {
                    rows[y].left = rows[y].left.min(left);
                    rows[y].end = rows[y].end.max(end);
                });
                used += 1;
            }
            self.segments.truncate(used);
        }
        let mut ranges = vec![0];
        let mut last_end = None;
        let mut packed = 0;
        for (y, row) in rows.iter_mut().enumerate() {
            if row.left >= row.end {
                continue;
            }
            row.offset = packed;
            let count = row.end - row.left;
            let start = y * self.width + row.left;
            if last_end == Some(start) {
                *ranges.last_mut().unwrap() += count as u32;
            } else {
                ranges.extend([start as u32, count as u32]);
            }
            last_end = Some(start + count);
            packed += count;
        }
        self.rows = rows;
        self.pixels = packed;
        ranges[0] = packed as u32;
        ranges
    }
}

/// One brush surface per paper texture. The paper and hair maps stay in WASM
/// across strokes. Planning a new run replaces the previous geometry.
#[cfg_attr(feature = "wasm", wasm_bindgen)]
pub struct BrushRaster {
    hairs: Box<[f32]>,
    paper: Box<[f32]>,
    scan: Scan,
    budget: f64,
}

#[cfg_attr(feature = "wasm", wasm_bindgen)]
impl BrushRaster {
    pub fn create(hairs: Box<[f32]>, paper: Box<[f32]>) -> BrushRaster {
        Self {
            hairs,
            paper,
            scan: Scan::default(),
            budget: 0.0,
        }
    }

    /// Input points are interleaved x/y pairs. Returns a packed pixel count
    /// followed by (offset, count) pairs in the caller's row-major patch.
    // Keep the patch coordinates as scalar WASM arguments to avoid allocating a buffer per run.
    #[allow(clippy::too_many_arguments)]
    pub fn plan(
        &mut self,
        points: &[f64],
        factors: &[f64],
        settings: &[f64],
        seed: u32,
        x: i32,
        y: i32,
        width: u32,
        height: u32,
        most: f64,
    ) -> Vec<u32> {
        let scan = &mut self.scan;
        scan.segments.clear();
        scan.pixels = 0;
        let Some(nib) = Nib::read(settings, seed) else {
            return vec![];
        };
        if width == 0
            || height == 0
            || height > 1_000_000
            || width.checked_mul(height).is_none()
            || points.len() < 4
            || !points.len().is_multiple_of(2)
            || !points.iter().all(|p| p.is_finite())
            || most.is_nan()
            || most <= 0.0
            || self.hairs.len() != HAIR_SIDE * HAIR_SIDE
            || (nib.tooth > 0.0 && self.paper.len() != PAPER_SIDE * PAPER_SIDE)
        {
            return vec![];
        }
        let count = points.len() / 2;
        let point = |i: usize| [points[i * 2], points[i * 2 + 1]];
        let mut total = 0.0;
        for i in 1..count {
            total += hypot2(point(i)[0] - point(i - 1)[0], point(i)[1] - point(i - 1)[1]);
        }
        if total < 0.05 || !total.is_finite() {
            return vec![];
        }
        self.budget = most;
        scan.nib = nib;
        scan.x = x as f64;
        scan.y = y as f64;
        scan.width = width as usize;
        scan.height = height as usize;
        scan.total = total;
        let mut travelled = 0.0;
        let mut last: Option<Section> = None;
        for i in 0..count {
            let center = point(i);
            let before = point(i.saturating_sub(1));
            let after = point((i + 1).min(count - 1));
            let dx = after[0] - before[0];
            let dy = after[1] - before[1];
            let chord = hypot2(dx, dy);
            let scale = if chord > 0.0 { chord } else { 1.0 };
            let step = hypot2(center[0] - before[0], center[1] - before[1]);
            let pressure = if factors.len() == count && factors[i].is_finite() {
                factors[i].clamp(0.25, 1.4)
            } else {
                1.0
            };
            let next = nib.section(
                center,
                [-dy / scale, dx / scale],
                travelled + step,
                total,
                pressure,
            );
            if let Some(prev) = last.filter(|_| step > 0.001) {
                scan.segments.push(Segment {
                    from: prev.center,
                    length: step,
                    unit: [
                        (center[0] - before[0]) / step,
                        (center[1] - before[1]) / step,
                    ],
                    travelled,
                    start_half: prev.half,
                    delta_half: next.half - prev.half,
                    corners: [prev.left, next.left, next.right, prev.right],
                });
            }
            travelled += step;
            last = Some(next);
        }
        if scan.segments.is_empty() {
            return vec![];
        }
        scan.ranges(most)
    }

    /// Both inputs contain only the spans returned by plan, in span order.
    pub fn paint(&self, strength: &mut [f32], cover: &mut [f32]) {
        let scan = &self.scan;
        if scan.pixels == 0 || strength.len() != scan.pixels || cover.len() != scan.pixels {
            return;
        }
        let nib = scan.nib;
        let edge = 1.0 / nib.soft.max(1.0);
        let mut work = 0;
        for segment in &scan.segments {
            if work as f64 >= self.budget {
                break;
            }
            work += scan.visit(segment, |row, left, end| {
                let span = scan.rows[row];
                let first = span.offset + left - span.left;
                let y = scan.y + row as f64;
                let py = y + 0.5 - segment.from[1];
                let [dx, dy] = segment.unit;
                for col in left..end {
                    let x = scan.x + col as f64;
                    let px = x + 0.5 - segment.from[0];
                    let along = px * dx + py * dy;
                    let across = py * dx - px * dy;
                    let t = (along / segment.length).clamp(0.0, 1.0);
                    let half = segment.start_half + segment.delta_half * t;
                    let mut share = (half - across.abs()) * edge + 0.5;
                    if share <= 0.0 {
                        continue;
                    }
                    let distance = segment.travelled + along;
                    let hair_x = wrap(across / nib.half * nib.across + nib.salt_x, HAIR_SIDE);
                    let hair_y = wrap(distance * nib.along + nib.salt_y, HAIR_SIDE);
                    let hair = self.hairs[hair_y * HAIR_SIDE + hair_x] as f64;
                    let mut held = 1.0;
                    if nib.dry > 0.0 {
                        held = 1.0 - nib.dry * (distance / scan.total) + hair * 0.5 * nib.dry;
                    }
                    if nib.tooth > 0.0 {
                        held +=
                            nib.tooth * texture_at(&self.paper, x + nib.grain_x, y + nib.grain_y);
                    }
                    if held <= 0.0 {
                        continue;
                    }
                    share = share.min(1.0) * (held.min(1.0) * nib.strength);
                    let deposit = nib.colour + nib.hairs * hair;
                    let index = first + (col - left);
                    let old = strength[index] as f64;
                    let old_cover = cover[index] as f64;
                    let amount = if nib.additive { deposit } else { deposit - old };
                    strength[index] = (old + share * amount) as f32;
                    cover[index] = (old_cover + share * (1.0 - old_cover)) as f32;
                }
            });
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn brush() -> BrushRaster {
        BrushRaster::create(vec![0.; 65536].into_boxed_slice(), Box::default())
    }

    const PLAIN: [f64; 16] = [
        4., 0., 0.5, 1., 1., 0., 1., 0., 0., 0., 0., 0., 0., 0., 0., 0.,
    ];

    #[test]
    fn pressure_interpolates_and_clamps_at_both_ends() {
        let mut tool = brush();
        let path = [0., 8., 40., 8.];
        let render = |tool: &mut BrushRaster, factors: &[f64]| {
            tool.plan(&path, factors, &PLAIN, 0, 0, 0, 40, 16, 5000.);
            let mut cover = vec![0.; 640];
            tool.paint(&mut [0.; 640], &mut cover);
            cover
        };
        let tapered = render(&mut tool, &[0., 10.]);
        assert_eq!(tapered, render(&mut tool, &[0.25, 1.4]));
        assert_eq!(tapered[4 * 40], 0.);
        assert_eq!(tapered[4 * 40 + 39], 1.);
        assert_eq!(render(&mut tool, &[0.25]), render(&mut tool, &[]));
        assert_eq!(render(&mut tool, &[f64::NAN, 1.]), render(&mut tool, &[]));
    }

    #[test]
    fn sparse_diagonal_only_transfers_the_intersected_rows() {
        let mut tool = brush();
        let spans = tool.plan(
            &[-1., -1., 300., 300.],
            &[],
            &PLAIN,
            0,
            0,
            0,
            256,
            256,
            f64::INFINITY,
        );
        let size = spans[0] as usize;
        assert!(size > 0 && size < 256 * 16);
        assert_eq!(
            spans[1..]
                .chunks_exact(2)
                .map(|r| r[1] as usize)
                .sum::<usize>(),
            size
        );
        let mut cover = vec![0.; size];
        let mut strength = vec![0.; size];
        tool.paint(&mut strength, &mut cover);
        assert!(
            strength
                .iter()
                .zip(&cover)
                .all(|(ink, alpha)| *ink == 0.5 * alpha)
        );
    }

    #[test]
    fn invalid_or_short_path_never_replays_a_previous_run() {
        let mut tool = brush();
        tool.plan(&[0., 0., 10., 10.], &[], &PLAIN, 0, 0, 0, 12, 12, 50.);
        for input in [[0., 0., 0.01, 0.], [0., f64::NAN, 1., 2.]] {
            assert!(
                tool.plan(&input, &[], &PLAIN, 0, 0, 0, 12, 12, 50.)
                    .is_empty()
            );
            let mut pixels = [0.; 144];
            tool.paint(&mut [0.; 144], &mut pixels);
            assert_eq!(pixels, [0.; 144]);
        }
    }
}
