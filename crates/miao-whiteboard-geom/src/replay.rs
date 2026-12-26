//! Brush recordings use a fixed stride across the WebAssembly boundary.
//! Input contact samples are [pressure, milliseconds, tilt_x, tilt_y].
//! Replay adds the position in front and a width multiplier at the end.

#[cfg(feature = "wasm")]
use wasm_bindgen::prelude::*;

const SAMPLE: usize = 6;
const POINT_LIMIT: usize = 4_000;
const SAMPLE_LIMIT: usize = 2_000;
const REACH: f64 = 100_000.;
const DURATION: f64 = 120_000.;

fn quantize(value: f64, units: f64) -> f64 {
    (value * units + 0.5).floor() / units
}

fn recording_slot(index: usize, kept: usize, count: usize) -> usize {
    let span = (kept - 1).max(1);
    (index * (count - 1) + span / 2) / span
}

/// Record relative to the first point so translating a stroke never changes
/// the encoded path. Preserve the first and last contact on a long gesture.
#[cfg_attr(feature = "wasm", wasm_bindgen)]
pub fn wb_record_brush(points: &[f64], contact: &[f64], pen: bool, budget: usize) -> Vec<f64> {
    let count = points.len() / 2;
    if count == 0
        || count > POINT_LIMIT
        || !points.len().is_multiple_of(2)
        || contact.len() != count * 4
    {
        return Vec::new();
    }
    let kept = count.min(budget).min(SAMPLE_LIMIT);
    if kept < count.min(2) || !points.iter().chain(contact).all(|x| x.is_finite()) {
        return Vec::new();
    }
    let mut result = Vec::with_capacity(kept * SAMPLE);
    let mut elapsed = 0_f64;
    for index in 0..kept {
        let slot = recording_slot(index, kept, count);
        let x = quantize(points[slot * 2] - points[0], 20.);
        let y = quantize(points[slot * 2 + 1] - points[1], 20.);
        if x.abs().max(y.abs()) > REACH {
            return Vec::new();
        }
        let raw = &contact[slot * 4..][..4];
        let force = if pen { raw[0].clamp(0., 1.) } else { 0.5 };
        elapsed = (raw[1] - contact[1]).round().clamp(elapsed, DURATION);
        result.extend_from_slice(&[
            x,
            y,
            quantize(force, 100.),
            elapsed,
            raw[2].round().clamp(-90., 90.),
            raw[3].round().clamp(-90., 90.),
        ]);
    }
    result
}

#[derive(Clone, Copy)]
struct Range {
    min: f64,
    max: f64,
}

impl Range {
    fn along(values: &[f64], axis: usize, stride: usize) -> Self {
        let mut range = Self {
            min: values[axis],
            max: values[axis],
        };
        for &v in values.iter().skip(axis).step_by(stride) {
            range.min = range.min.min(v);
            range.max = range.max.max(v);
        }
        range
    }

    fn span(self) -> f64 {
        self.max - self.min
    }

    fn map(self, value: f64, dest: Self) -> f64 {
        if self.span() == 0. {
            return (dest.min + dest.max) * 0.5;
        }
        dest.min + (value - self.min) * (dest.span() / self.span())
    }
}

/// Normalized distance along a line, for matching dense samples against a
/// sparser editable polyline. A stationary mark is parameterized by time order.
fn distances(points: &[f64]) -> Vec<f64> {
    let mut lengths = Vec::with_capacity(points.len() / 2);
    lengths.push(0.);
    let mut total = 0.;
    for i in (2..points.len()).step_by(2) {
        total += (points[i] - points[i - 2]).hypot(points[i + 1] - points[i - 1]);
        lengths.push(total);
    }
    let steps = (lengths.len() - 1).max(1) as f64;
    for (index, value) in lengths.iter_mut().enumerate() {
        *value = if total > 0. {
            *value / total
        } else {
            index as f64 / steps
        };
    }
    lengths
}

fn interval(knots: &[f64], cursor: &mut usize, distance: f64) -> (usize, usize, f64) {
    while *cursor + 1 < knots.len() && knots[*cursor + 1] < distance {
        *cursor += 1;
    }
    let left = *cursor;
    let right = (left + 1).min(knots.len() - 1);
    let span = knots[right] - knots[left];
    let ratio = if span > 0. {
        (distance - knots[left]) / span
    } else {
        0.
    };
    (left, right, ratio)
}

fn nearby(source: &[f64], knots: &[f64], target: &[f64], times: &[f64], tolerance: f64) -> bool {
    let mut cursor = 0;
    times
        .iter()
        .zip(target.chunks_exact(2))
        .all(|(&time, point)| {
            let (left, right, ratio) = interval(knots, &mut cursor, time);
            (0..2).all(|axis| {
                let a = source[2 * left + axis];
                let b = source[2 * right + axis];
                (point[axis] - (a + (b - a) * ratio)).abs() <= tolerance
            })
        })
}

// When the recording budget drops points, their corners may be far from
// the chord between the two retained contacts. Check the retained vertices
// against their exact slots, accounting for a move or resize. Two endpoints
// alone cannot distinguish a straight segment from an unrelated path.
fn recording_knots(path: &[f64], line: &[f64]) -> Option<Vec<f64>> {
    let kept = path.len() / 2;
    let count = line.len() / 2;
    if kept < 3 || kept >= count {
        return None;
    }
    let mut knots = Vec::with_capacity(kept);
    let mut retained = Vec::with_capacity(path.len());
    for i in 0..kept {
        let at = recording_slot(i, kept, count);
        knots.push(at as f64);
        retained.extend_from_slice(&line[2 * at..2 * at + 2]);
    }
    for axis in 0..2 {
        let original = Range::along(path, axis, 2);
        let current = Range::along(&retained, axis, 2);
        for i in (axis..path.len()).step_by(2) {
            if (original.map(path[i], current) - retained[i]).abs() > 0.2 {
                return None;
            }
        }
    }
    Some(knots)
}

fn interpolate_contacts(
    raw: &[f64],
    line: &[f64],
    source: &[f64],
    dest: impl Iterator<Item = f64>,
) -> Vec<f64> {
    let mut fitted = Vec::with_capacity(line.len() * 3);
    let mut cursor = 0;
    for (point, distance) in line.chunks_exact(2).zip(dest) {
        let (left, right, ratio) = interval(source, &mut cursor, distance);
        fitted.extend_from_slice(point);
        for field in 2..SAMPLE {
            let a = raw[left * SAMPLE + field];
            let b = raw[right * SAMPLE + field];
            fitted.push(a + ratio * (b - a));
        }
    }
    fitted
}

fn fit_contacts(raw: &[f64], line: &[f64]) -> Option<Vec<f64>> {
    if line.is_empty() {
        return Some(raw.to_vec());
    }
    let mut path = Vec::with_capacity(raw.len() / 3);
    for point in raw.chunks_exact(SAMPLE) {
        path.extend_from_slice(&point[..2]);
    }
    if let Some(knots) = recording_knots(&path, line) {
        return Some(interpolate_contacts(
            raw,
            line,
            &knots,
            (0..line.len() / 2).map(|v| v as f64),
        ));
    }
    let mut reach = 0_f64;
    for axis in 0..2 {
        let original = Range::along(&path, axis, 2);
        let current = Range::along(line, axis, 2);
        reach = reach.max(current.span());
        for v in path.iter_mut().skip(axis).step_by(2) {
            *v = original.map(*v, current);
        }
    }
    if path.len() == line.len() && path.iter().zip(line).all(|(a, b)| (a - b).abs() <= 0.2) {
        let mut fitted = Vec::with_capacity(line.len() * 3);
        for (sample, xy) in raw.chunks_exact(SAMPLE).zip(line.chunks_exact(2)) {
            fitted.extend_from_slice(xy);
            fitted.extend_from_slice(&sample[2..]);
        }
        return Some(fitted);
    }
    let source = distances(&path);
    let dest = distances(line);
    // Check in both directions so a simplified trace cannot erase a corner
    // or introduce a loop. Scale and translation were removed above.
    let tolerance = 0.9 + (reach * 0.018).min(8.);
    if !nearby(&path, &source, line, &dest, tolerance)
        || !nearby(line, &dest, &path, &source, tolerance)
    {
        return None;
    }
    Some(interpolate_contacts(raw, line, &source, dest.into_iter()))
}

/// Fit the contacts to the current line and calculate the nib response.
/// An empty line requests the recorded coordinates of a drawing edit.
#[cfg_attr(feature = "wasm", wasm_bindgen)]
pub fn wb_fit_brush(raw: &[f64], geometry: &[f64], zoom: f64, pen: bool) -> Vec<f64> {
    if raw.is_empty()
        || !raw.len().is_multiple_of(SAMPLE)
        || raw.len() > SAMPLE_LIMIT * SAMPLE
        || !geometry.len().is_multiple_of(2)
        || geometry.len() > POINT_LIMIT * 2
        || !(zoom.is_finite() && zoom > 0.)
        || !raw.iter().chain(geometry).all(|x| x.is_finite())
    {
        return Vec::new();
    }
    let mut time = 0.;
    for sample in raw.chunks_exact(SAMPLE) {
        if sample[0].abs().max(sample[1].abs()) > REACH
            || !(0. ..=1.).contains(&sample[2])
            || !(time..=DURATION).contains(&sample[3])
            || sample[4].abs().max(sample[5].abs()) > 90.
        {
            return Vec::new();
        }
        time = sample[3];
    }
    let Some(fitted) = fit_contacts(raw, geometry) else {
        return Vec::new();
    };
    let mut result = Vec::with_capacity(fitted.len() / SAMPLE * 7);
    let mut width = 1.;
    for (index, sample) in fitted.chunks_exact(SAMPLE).enumerate() {
        let first = index == 0;
        let elapsed = if first {
            0.
        } else {
            sample[3] - fitted[(index - 1) * SAMPLE + 3]
        };
        let tilt = (sample[4].hypot(sample[5]) / 90.).min(1.);
        let mut target = 0.25 + sample[2].sqrt() + tilt * 0.24;
        if !pen {
            let velocity = if first {
                0.
            } else {
                let prior = &fitted[(index - 1) * SAMPLE..];
                (sample[0] - prior[0]).hypot(sample[1] - prior[1]) * zoom / elapsed.max(8.)
            };
            target *= 1.12 - 0.35 * velocity / (velocity + 1.);
        }
        let response = if first {
            1.
        } else {
            (elapsed.max(4.) / (elapsed.max(4.) + 8.)).min(1.)
        };
        width += (target - width) * response;
        result.extend_from_slice(sample);
        result.push(width.clamp(0.25, 1.4));
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn recording_keeps_endpoints_and_monotonic_time() {
        let path = [3., 10., 8., 12., 12., 12., 20., 0.];
        let data = [
            0.1, 500., 0., 0., 0.3, 480., 0., 0., 0.6, 620., 0., 0., 1., 680., 100., -100.,
        ];
        let compact = wb_record_brush(&path, &data, true, 2);
        assert_eq!(
            compact,
            [0., 0., 0.1, 0., 0., 0., 17., -10., 1., 180., 90., -90.]
        );
        let full = wb_record_brush(&path, &data, true, 4);
        assert_eq!(full[9], 0.);
        assert!(wb_record_brush(&path, &[], true, 2).is_empty());
    }

    #[test]
    fn omitted_extrema_keep_current_geometry_and_interpolated_pressure() {
        let line = [0., 0., 3., 15., 6., 0., 9., -40., 12., 0.];
        let input = [
            0., 0., 0., 0., 0.25, 5., 0., 0., 0.5, 10., 0., 0., 0.75, 15., 0., 0., 1., 20., 0., 0.,
        ];
        let compact = wb_record_brush(&line, &input, true, 3);
        let fitted = wb_fit_brush(&compact, &line, 1., true);
        assert_eq!(&fitted[7..11], &[3., 15., 0.25, 5.]);
        assert_eq!(&fitted[21..25], &[9., -40., 0.75, 15.]);
        let endpoints = wb_record_brush(&line, &input, true, 2);
        assert!(wb_fit_brush(&endpoints, &line, 1., true).is_empty());
    }

    #[test]
    fn only_replays_compatible_geometry() {
        let samples = [
            0., 0., 0.2, 0., 0., 0., 5., 0., 0.5, 10., 0., 0., 10., 0., 1., 20., 0., 0.,
        ];
        let fit = wb_fit_brush(&samples, &[2., 6., 10., 6., 22., 6.], 1., true);
        assert_eq!(&fit[..2], &[2., 6.]);
        assert_eq!(&fit[14..16], &[22., 6.]);
        assert!(fit[6] < fit[13] && fit[13] < fit[20]);
        assert!(wb_fit_brush(&samples, &[0., 0., 10., 12., 20., 0.], 1., true).is_empty());
        assert!(wb_fit_brush(&samples, &[0., 0., 1.], 1., false).is_empty());
    }

    #[test]
    fn stylus_tilt_and_elapsed_time_affect_the_result() {
        let mut samples = [0., 0., 0.5, 0., 0., 0., 50., 0., 0.5, 10., 0., 0.];
        let plain = wb_fit_brush(&samples, &[], 1., true);
        let fast = wb_fit_brush(&samples, &[], 1., false);
        samples[10] = 60.;
        assert!(wb_fit_brush(&samples, &[], 1., true)[13] > plain[13]);
        samples[10] = 0.;
        samples[9] = 100.;
        assert!(wb_fit_brush(&samples, &[], 1., false)[13] > fast[13]);
    }
}
