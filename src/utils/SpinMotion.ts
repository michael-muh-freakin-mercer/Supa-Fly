// The spin's timing and camera, from SpinTrip's `spinProfile.ts`, `timeline.ts` and `framing.ts`: a quick wind-up, a
// sustained blur, a long slowdown, then a dive onto the place.

/**
 * How long the sticker must be held, how long the globe spins, and how long the reveal turns and drops the pin.
 */
export const SPIN_TIMING = {
  holdMs: 1500,
  spinMs: 5000,
  revealTurnMs: 1700,
  pinDropAtMs: 1250,
  pinDropMs: 950,
  revealMs: 2300,
} as const;

// Where the velocity curve ramps up, holds at full speed, and how slowly it ends.
const RAMP = 0.12;
const HOLD = 0.45;
const DRIFT = 0.018;
const SAMPLES = 600;
const DEG = Math.PI / 180;

/**
 * The spin's angular velocity at a point of it, the peak being 1.
 * @param progress - How far through the spin, 0 to 1.
 * @returns The velocity.
 */
export const spinVelocity = (progress: number) => {
  if (progress <= 0) {
    return 0.03;
  }

  if (progress < RAMP) {
    const u = progress / RAMP;

    return 0.03 + 0.97 * u * u * (3 - 2 * u);
  }

  if (progress < HOLD) {
    return 1;
  }

  const u = Math.max(0, 1 - progress) / (1 - HOLD);

  return DRIFT + (1 - DRIFT) * u ** 2.2;
};

// The running area under the velocity curve, to turn it into distance turned.
const AREA_TABLE = [0];

for (let index = 1; index <= SAMPLES; index += 1) {
  AREA_TABLE.push((AREA_TABLE[index - 1] ?? 0) + spinVelocity((index - 0.5) / SAMPLES) / SAMPLES);
}

/**
 * The area under the whole velocity curve: turns a total rotation into a real speed.
 */
export const SPIN_AREA = AREA_TABLE[SAMPLES] ?? 1;

/**
 * How much of the spin's total rotation is done at a point of it.
 * @param progress - How far through the spin, 0 to 1.
 * @returns The fraction turned, 0 to 1.
 */
export const spinProgress = (progress: number) => {
  const x = Math.min(1, Math.max(0, progress)) * SAMPLES;
  const index = Math.min(SAMPLES - 1, Math.floor(x));
  const low = AREA_TABLE[index] ?? 0;
  const high = AREA_TABLE[index + 1] ?? low;

  return (low + (high - low) * (x - index)) / SPIN_AREA;
};

/**
 * The camera's distance at which the whole globe fits the view with room to spare.
 * @param fovDeg - The vertical field of view, in degrees.
 * @param aspect - The view's width over its height.
 * @returns The distance, in globe radii.
 */
export const fitDistance = (fovDeg: number, aspect: number) => {
  const halfV = (fovDeg / 2) * DEG;
  const halfH = Math.atan(Math.tan(halfV) * aspect);

  return Math.max(1 / Math.sin(0.88 * halfH), 1 / Math.sin(0.62 * halfV));
};

/**
 * Where the camera stands: the whole globe at rest, pulled in a touch while it spins, a dive onto the place for the
 * reveal.
 * @param options - Whether the reveal shot is on, whether it's spinning, the fit distance and the place's latitude.
 * @returns The distance in radii and the tilt above the equator in radians.
 */
export const cameraShot = (options: {
  reveal: boolean;
  spinning: boolean;
  fit: number;
  latDeg: number;
}) => {
  if (options.reveal) {
    return {
      dist: options.fit * 0.55,
      elevation: Math.min(1.05, Math.max(-1.05, options.latDeg * DEG)),
    };
  }

  return options.spinning
    ? { dist: options.fit * 0.9, elevation: 0.2 }
    : { dist: options.fit, elevation: 0.26 };
};
