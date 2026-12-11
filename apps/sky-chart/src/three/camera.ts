// Camera helper shared by the 3D scenes: keeps the framing on narrow (portrait) screens.

/**
 * Vertical field of view, in degrees, such that the narrower side of the viewport spans `fov` degrees.
 * On a landscape viewport it is `fov`; on a portrait one it widens so the scene is not cropped on the sides.
 */
export function fitFov(fov: number, aspect: number): number {
  if (!(aspect > 0) || aspect >= 1) return fov
  const half = (fov / 2) * (Math.PI / 180)
  return 2 * Math.atan(Math.tan(half) / aspect) * (180 / Math.PI)
}
