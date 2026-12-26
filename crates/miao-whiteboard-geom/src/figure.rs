//! Orthographic character rig for diagrams. Measurements use a person's
//! standing height as 1000 units. The ground is y=0, with y increasing down.
//! Each side is projected separately so a bent leg can face the camera.

use libm::{cos, hypot, sin, sqrt};

type Point = [f64; 2];

const ARM: f64 = 162.0;
const FOREARM: f64 = 140.0;

/// Solve in the image plane. Outside the reach envelope the bones extend
/// towards the goal. At the shoulder the elbow folds outwards.
fn reach([x, y]: Point, goal: Point, side: f64) -> [Point; 2] {
    let (dx, dy) = (goal[0] - x, goal[1] - y);
    let distance = hypot(dx, dy);
    let (u, v) = if distance < 0.01 {
        (0., 1.)
    } else {
        (dx / distance, dy / distance)
    };
    let span = distance.clamp(ARM - FOREARM + 4., ARM + FOREARM);
    let bend = (span * span + ARM * ARM - FOREARM * FOREARM) / (2. * span);
    let outside = sqrt((ARM * ARM - bend * bend).max(0.)) * side;
    let elbow = [x + bend * u + v * outside, y + bend * v - u * outside];
    [elbow, [x + span * u, y + span * v]]
}

/// Each arm has a gesture code and an optional point (code 1). Gesture
/// coordinates are relative to the moving body so they also work seated.
fn hand(
    command: &[f64],
    side: f64,
    chest: Point,
    face: Point,
    hip: Point,
    heading: f64,
    seated: bool,
) -> Point {
    let [x, y] = chest;
    let forward = if heading.abs() < 0.1 {
        side
    } else {
        heading.signum()
    };
    match command[0] as i32 {
        1 => [command[1], command[2]],
        2 => [face[0] + side * 65., face[1] + 24.], // ear
        3 => [face[0] + side * 16., face[1] + 87.], // chin
        4 => [face[0] + side * 49., face[1] - 43.], // hair
        5 => [x + 21. * side, y + 97.],
        6 => [hip[0] + side * 111., hip[1] - 48.],
        7 => [hip[0] + side * 48. + 101. * heading, hip[1] - 50.],
        8 => [x - side * 73., y + 116. + 15. * side],
        9 => [x + side * 215., y - 108.],
        10 => [x + side * 157., y - 278.],
        11 => [x + side * 79. + heading * 112., y + 154.],
        12 => [
            x + side * 101. + heading * 150.,
            y + if seated { 187. } else { 127. },
        ],
        13 => [x + forward * 193., y + 84.],
        _ if seated => [hip[0] + side * 87. + heading * 140., hip[1] - 59.],
        _ => [
            x + side * 144. + command[1],
            y + 276. - command[1].abs() * 0.25,
        ],
    }
}

/// Input: azimuth, lean, gait (0 standing, 1 walking, 2 seated), build,
/// then two triples for arms, nearest first. Returns head, neck, rib cage,
/// pelvis, then shoulder, elbow, wrist, hip, knee, ankle and toe on each side.
pub fn solve(settings: &[f64]) -> Vec<f64> {
    if settings.len() != 10 || !settings.iter().all(|v| v.is_finite() && v.abs() < 1e8) {
        return vec![];
    }
    let angle = settings[0].to_radians();
    let (front, heading) = (cos(angle), sin(angle));
    let lean = settings[1].clamp(-1., 1.) * 0.34;
    let (drop, shift) = (cos(lean), sin(lean));
    let walking = settings[2] == 1.;
    let seated = settings[2] == 2.;
    let build = settings[3].clamp(0.85, 1.18);
    let pelvis = [
        0.,
        if seated {
            -279.
        } else if walking {
            -463.
        } else {
            -488.
        },
    ];
    let spine = |height: f64| [shift * height, pelvis[1] - drop * height];
    let chest = spine(275.);
    let neck = spine(313.);
    let mut head = spine(414.);
    head[0] += heading * 16.;
    let mut points = vec![head, neck, chest, pelvis];
    let camera_side = if heading * front < 0. { 1. } else { -1. };
    for i in 0..2 {
        let sign = if i == 0 { 1. } else { -1. };
        let side = camera_side * sign;
        let stride = if walking { sign * heading } else { 0. };
        let width = (0.19 + 0.81 * front.abs()) * build;
        let seat = if seated { 207. * heading } else { 0. };
        let hip = [side * 61. * width, pelvis[1] + sign * 5.];
        let knee = [
            hip[0] + side * 14. * front.abs() + seat + stride * 114.,
            if seated {
                -237.
            } else {
                -249. + sign * if walking { 18. } else { 6. }
            },
        ];
        let ankle = [
            hip[0] + side * 27. * front.abs() + seat * 0.98 + stride * 210.,
            -40. + sign * if walking { 14. } else { 4. },
        ];
        let toe = [
            ankle[0] + heading * 105. + side * front.abs() * 25.,
            ankle[1] + 28.,
        ];
        let shoulder = [
            chest[0] + side * 114. * width * drop,
            chest[1] + side * 114. * width * shift,
        ];
        let mut control = settings[4 + 3 * i..7 + 3 * i].to_vec();
        if control[0] == 0. && walking {
            control[1] = -stride * 165.;
        }
        let target = hand(&control, side, chest, head, hip, heading, seated);
        // When raised, fold the elbow away from the head. When reaching
        // across a profile, prefer an elbow below the wrist.
        let fold = if target[1] < shoulder[1] { -side } else { side };
        let [elbow, wrist] = reach(shoulder, target, fold);
        points.extend([shoulder, elbow, wrist, hip, knee, ankle, toe]);
    }
    points.into_iter().flatten().collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn wrist_cannot_detach_or_stretch() {
        for goal in [[0., 0.], [-60., 10.], [600., 2000.], [110., -113.]] {
            let [bend, tip] = reach([0., 0.], goal, -1.);
            assert!((hypot(bend[0], bend[1]) - ARM).abs() < 1e-6);
            assert!((hypot(tip[0] - bend[0], tip[1] - bend[1]) - FOREARM).abs() < 1e-6);
            assert!(hypot(tip[0], tip[1]) <= 302.0001);
        }
    }

    #[test]
    fn all_views_and_gestures_stay_finite() {
        assert!(solve(&[]).is_empty());
        assert!(solve(&[f64::NAN; 10]).is_empty());
        for yaw in [-180., -90., 0., 55., 180.] {
            for gait in 0..3 {
                for action in 0..14 {
                    let p = solve(&[
                        yaw,
                        0.2,
                        gait as f64,
                        1.,
                        action as f64,
                        50.,
                        -550.,
                        0.,
                        0.,
                        0.,
                    ]);
                    assert_eq!(p.len(), 36);
                    assert!(p.iter().all(|v| v.is_finite()));
                    assert!(p[1] < p[5] && p[5] < p[7]);
                    assert!(p[7] < p[17] && p[17] < p[19]);
                }
            }
        }
    }
}
