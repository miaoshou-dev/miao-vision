//! Convert the coverage of a line of type into closed polygons.
//!
//! The renderer supplies a monochrome mask shaped in the user's language.
//! Keep the ink on the right while walking each boundary, choosing a right
//! turn first at a diagonal join. Holes then have the opposite winding.

type Vertex = [i32; 2];

/// Remove staircase artifacts while preserving tips and thin stems. The
/// stack stores indices into the input so a jagged glyph cannot recurse.
fn simplify(path: &[Vertex], result: &mut Vec<i32>) {
    if path.len() < 5 {
        return;
    }
    let end = path.len() - 1;
    let mut stack = vec![(0, end)];
    let mut start = true;
    while let Some((i, j)) = stack.pop() {
        let [x, y] = path[i];
        let dx = (path[j][0] - x) as f64;
        let dy = (path[j][1] - y) as f64;
        let squared = dx * dx + dy * dy;
        let mut worst = 0.48;
        let mut split = None;
        for (k, p) in path.iter().enumerate().take(j).skip(i + 1) {
            let a = (p[0] - x) as f64;
            let b = (p[1] - y) as f64;
            let t = if squared > 0.0 {
                ((a * dx + b * dy) / squared).clamp(0., 1.)
            } else {
                0.
            };
            let error = (a - t * dx).powi(2) + (b - t * dy).powi(2);
            if error > worst {
                worst = error;
                split = Some(k);
            }
        }
        if let Some(k) = split {
            stack.push((k, j));
            stack.push((i, k));
        } else {
            if start && !result.is_empty() {
                result.extend([-1, -1]);
            }
            start = false;
            result.extend(path[i]);
        }
    }
}

/// Input is one byte of coverage per pixel. Output is a flat coordinate
/// stream with (-1,-1) between contours. Reject excessive work in either
/// dimension, or an image that could produce megabytes of path data.
pub fn outlines(width: usize, mask: &[u8]) -> Vec<i32> {
    if width == 0
        || width > 32768
        || mask.is_empty()
        || mask.len() > 2_097_152
        || !mask.len().is_multiple_of(width)
    {
        return vec![];
    }
    let stride = width + 1;
    let height = mask.len() / width;
    let mut exits = vec![0_u8; stride * (height + 1)];
    for (i, &alpha) in mask.iter().enumerate() {
        if alpha < 106 {
            continue;
        }
        let a = i + i / width;
        if i < width || mask[i - width] < 106 {
            exits[a] |= 1;
        }
        if i % width == width - 1 || mask[i + 1] < 106 {
            exits[a + 1] |= 2;
        }
        if i + width >= mask.len() || mask[i + width] < 106 {
            exits[a + 1 + stride] |= 4;
        }
        if i % width == 0 || mask[i - 1] < 106 {
            exits[a + stride] |= 8;
        }
    }
    let mut rings = Vec::new();
    let mut contour = Vec::new();
    for first in 0..exits.len() {
        while exits[first] != 0 {
            let mut current = first;
            let mut direction = exits[first].trailing_zeros();
            contour.clear();
            loop {
                contour.push([(current % stride) as i32, (current / stride) as i32]);
                exits[current] &= !(1 << direction);
                current = match direction {
                    0 => current + 1,
                    1 => current + stride,
                    2 => current - 1,
                    _ => current - stride,
                };
                if current == first {
                    contour.push(contour[0]);
                    break;
                }
                if contour.len() > 16384 || exits[current] == 0 {
                    return vec![];
                }
                for turn in [1, 0, 3] {
                    let next = (direction + turn) % 4;
                    if exits[current] & (1 << next) != 0 {
                        direction = next;
                        break;
                    }
                }
            }
            simplify(&contour, &mut rings);
            if rings.len() > 131072 {
                return vec![];
            }
        }
    }
    rings
}

#[cfg(test)]
mod tests {
    use super::*;

    fn check(width: usize, mask: &[u8], count: usize) {
        let hulls = outlines(width, mask);
        assert_eq!(hulls.iter().filter(|&&x| x == -1).count(), 2 * (count - 1));
        assert_eq!(hulls.len(), 8 * count + 2 * (count - 1));
    }

    #[test]
    fn keeps_holes_corners_and_diagonal_dots() {
        check(3, &[255; 9], 1);
        check(3, &[255, 255, 255, 255, 0, 255, 255, 255, 255], 2);
        check(2, &[255, 0, 0, 255], 2);
        check(2, &[0, 255, 255, 0], 2);
    }

    #[test]
    fn malformed_or_blank_masks_are_empty() {
        assert!(outlines(0, &[255]).is_empty());
        assert!(outlines(2, &[0, 255, 255]).is_empty());
        assert!(outlines(2, &[4, 0, 11, 70]).is_empty());
    }
}
