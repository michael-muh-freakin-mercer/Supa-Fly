'use client';

import { Stars, useTexture } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  cameraShot,
  fitDistance,
  SPIN_AREA,
  SPIN_TIMING,
  spinProgress,
  spinVelocity,
} from '@/utils/SpinMotion';
import {
  ATMOSPHERE_FRAGMENT,
  ATMOSPHERE_VERTEX,
  EARTH_FRAGMENT,
  EARTH_VERTEX,
} from './GlobeShaders';

/**
 * Where a spin stands: idle, spinning, turning to the place, or landed on it, since `startedAt` (performance time).
 */
export type GlobeSpin = {
  phase: 'idle' | 'spinning' | 'revealing' | 'revealed';
  startedAt: number;
  target: { lat: number; lon: number } | undefined;
  reduced: boolean;
};

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const FOV = 36;
const IDLE_SPEED = 0.1;
const SPIN_TURNS = 9;
// Virtual shutter time: how many seconds of rotation get smeared into one frame.
const EXPOSURE = 0.032;
const UP = new THREE.Vector3(0, 1, 0);

const mod = (n: number, m: number) => ((n % m) + m) % m;

const damp = (current: number, target: number, rate: number, dt: number) =>
  current + (target - current) * (1 - Math.exp(-rate * dt));

// Rotation about Y that brings a longitude to face the camera.
const facing = (lon: number) => -Math.PI / 2 - lon * DEG;

// The angle congruent to `angle` that is closest to `near`.
const nearest = (angle: number, near: number) => near + mod(angle - near + Math.PI, TAU) - Math.PI;

// A bounce that lands at 1: the pin dropping onto the map.
const bounceOut = (t: number) => {
  const n = 7.5625;
  const d = 2.75;

  if (t < 1 / d) {
    return n * t * t;
  }

  if (t < 2 / d) {
    const u = t - 1.5 / d;

    return n * u * u + 0.75;
  }

  if (t < 2.5 / d) {
    const u = t - 2.25 / d;

    return n * u * u + 0.9375;
  }

  const u = t - 2.625 / d;

  return n * u * u + 0.984375;
};

// Cubic Hermite: start at `p0` moving `v0` units a second, arrive at `p1` at rest after `T` seconds.
const settle = (p0: number, v0: number, p1: number, s: number, T: number) => {
  const s2 = s * s;
  const s3 = s2 * s;

  return (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * T * v0 + (-2 * s3 + 3 * s2) * p1;
};

const surfacePoint = (lat: number, lon: number) => {
  const phi = (90 - lat) * DEG;
  const theta = (lon + 180) * DEG;

  return new THREE.Vector3(
    -Math.sin(phi) * Math.cos(theta),
    Math.cos(phi),
    Math.sin(phi) * Math.sin(theta),
  );
};

type Rig = {
  rot: number;
  vel: number;
  phase: GlobeSpin['phase'];
  t0: number;
  from: number;
  to: number;
  v0: number;
  dist: number;
  elevation: number;
  // Reduced motion, read once in the browser: the globe doesn't drift at rest either.
  still: boolean | undefined;
};

type PinParts = {
  pin: THREE.Group | null;
  body: THREE.Group | null;
  ring: THREE.Mesh | null;
  ringMaterial: THREE.MeshBasicMaterial | null;
};

// Starts a phase: where the turn goes from and to. A spin ends with the place on the far side, so it stays hidden.
const startPhase = (rig: Rig, spin: GlobeSpin, target: number) => {
  if (spin.phase === 'spinning') {
    rig.from = rig.rot;
    rig.to = rig.from + SPIN_TURNS * TAU + mod(target + Math.PI - rig.from, TAU);
  }

  if (spin.phase === 'revealing') {
    rig.from = rig.rot;
    rig.v0 = rig.vel;
    const delta = mod(target - rig.from, TAU);
    rig.to = rig.from + (delta < Math.PI * 0.6 ? delta + TAU : delta);
  }

  rig.phase = spin.phase;
  rig.t0 = spin.startedAt;
};

// Turns the globe for this frame: the spin's curve, the reveal's settle, a snap onto the place, or the idle drift.
const turn = (
  rig: Rig,
  options: { spin: GlobeSpin; target: number; elapsed: number; dt: number; still: boolean },
) => {
  const { spin, elapsed, dt } = options;
  const seconds = SPIN_TIMING.spinMs / 1000;

  if (spin.phase === 'spinning' && !spin.reduced) {
    const drift = ((rig.to - rig.from) * spinVelocity(1)) / (SPIN_AREA * seconds);
    rig.rot =
      rig.from +
      (rig.to - rig.from) * spinProgress(elapsed / SPIN_TIMING.spinMs) +
      (drift * Math.max(0, elapsed - SPIN_TIMING.spinMs)) / 1000;

    return;
  }

  if (spin.phase === 'revealing' && !spin.reduced) {
    rig.rot = settle(
      rig.from,
      rig.v0,
      rig.to,
      Math.min(1, elapsed / SPIN_TIMING.revealTurnMs),
      SPIN_TIMING.revealTurnMs / 1000,
    );

    return;
  }

  if (spin.phase !== 'idle') {
    const goal = nearest(options.target, rig.rot);
    rig.rot = spin.reduced ? goal : damp(rig.rot, goal, 8, dt);

    return;
  }

  if (!options.still) {
    rig.rot += IDLE_SPEED * dt;
  }
};

// Frames the whole globe at rest and dives onto the place for the reveal.
const aimCamera = (options: {
  camera: THREE.Camera;
  aspect: number;
  rig: Rig;
  spin: GlobeSpin;
  elapsed: number;
  dt: number;
}) => {
  const { rig, spin, dt } = options;
  const shot = cameraShot({
    reveal: spin.phase === 'revealed' || (spin.phase === 'revealing' && options.elapsed > 420),
    spinning: spin.phase === 'spinning',
    fit: fitDistance(FOV, options.aspect),
    latDeg: spin.target?.lat ?? 0,
  });
  const snap = rig.dist === 0 || spin.reduced;
  rig.dist = snap ? shot.dist : damp(rig.dist, shot.dist, 3, dt);
  rig.elevation = snap ? shot.elevation : damp(rig.elevation, shot.elevation, 3, dt);
  options.camera.position.set(
    0,
    Math.sin(rig.elevation) * rig.dist,
    Math.cos(rig.elevation) * rig.dist,
  );
  options.camera.lookAt(0, 0, 0);
};

// The sticker falls along the surface normal and bounces flat onto the map, then pulses.
const dropPin = (parts: PinParts, spin: GlobeSpin, elapsed: number) => {
  const { pin, body, ring, ringMaterial } = parts;

  if (!pin || !body || !ring || !ringMaterial) {
    return;
  }

  const dropping =
    spin.phase === 'revealing' && !spin.reduced && elapsed >= SPIN_TIMING.pinDropAtMs;
  const landed = spin.phase === 'revealed';
  pin.visible = spin.target !== undefined && (dropping || landed);

  if (!spin.target || !pin.visible) {
    return;
  }

  const normal = surfacePoint(spin.target.lat, spin.target.lon);
  pin.position.copy(normal);
  pin.quaternion.setFromUnitVectors(UP, normal);
  const t = landed ? 1 : Math.min(1, (elapsed - SPIN_TIMING.pinDropAtMs) / SPIN_TIMING.pinDropMs);
  body.position.y = (1 - bounceOut(t)) * 0.8;
  body.scale.setScalar(Math.min(1, t * 8) * (1 + (1 - bounceOut(t)) * 1.6));
  ring.visible = landed && !spin.reduced;
  const pulse = (performance.now() / 1600) % 1;
  ring.scale.setScalar(1 + pulse * 1.6);
  ringMaterial.opacity = 0.75 * (1 - pulse);
};

// The Earth, its atmosphere, the stars and the pin, turned each frame by the spin.
const Scene = (props: { spin: GlobeSpin }) => {
  const gl = useThree((state) => state.gl);
  const [day, night] = useTexture(
    ['/textures/earth-day.jpg', '/textures/earth-night.jpg'],
    (textures) => {
      for (const texture of textures) {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = THREE.RepeatWrapping;
        texture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
        texture.needsUpdate = true;
      }
    },
  );
  const earth = useRef<THREE.Group>(null);
  const stars = useRef<THREE.Group>(null);
  const pin = useRef<THREE.Group>(null);
  const pinBody = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const ringMaterial = useRef<THREE.MeshBasicMaterial>(null);
  const earthMaterial = useRef<THREE.ShaderMaterial>(null);
  const rig = useRef<Rig>({
    rot: facing(-96),
    vel: IDLE_SPEED,
    phase: 'idle',
    t0: 0,
    from: 0,
    to: 0,
    v0: 0,
    dist: 0,
    elevation: 0.26,
    still: undefined,
  });
  const uniforms = {
    uDay: { value: day },
    uNight: { value: night },
    uSun: { value: new THREE.Vector3(-0.74, 0.2, 0.64).normalize() },
    uBlur: { value: 0 },
  };

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const r = rig.current;
    const { spin } = props;
    const elapsed = performance.now() - spin.startedAt;
    const target = spin.target ? facing(spin.target.lon) : 0;
    r.still ??= window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (spin.phase !== r.phase || spin.startedAt !== r.t0) {
      startPhase(r, spin, target);
    }

    const before = r.rot;
    turn(r, { spin, target, elapsed, dt, still: r.still });
    r.vel = (r.rot - before) / dt;

    if (earth.current && stars.current) {
      earth.current.rotation.y = r.rot;
      stars.current.rotation.y = r.rot * 0.05;
    }

    const blur = earthMaterial.current?.uniforms.uBlur;

    if (blur) {
      blur.value = spin.reduced
        ? 0
        : Math.min(0.14, (Math.max(0, Math.abs(r.vel) - 0.5) * EXPOSURE) / TAU);
    }

    aimCamera({
      camera: state.camera,
      aspect: state.size.width / state.size.height,
      rig: r,
      spin,
      elapsed,
      dt,
    });
    dropPin(
      {
        pin: pin.current,
        body: pinBody.current,
        ring: ring.current,
        ringMaterial: ringMaterial.current,
      },
      spin,
      elapsed,
    );
  });

  return (
    <>
      <group ref={stars}>
        <Stars radius={90} depth={50} count={2200} factor={3.2} saturation={0} fade speed={0.6} />
      </group>
      <group ref={earth}>
        <mesh>
          <sphereGeometry args={[1, 96, 64]} />
          <shaderMaterial
            ref={earthMaterial}
            vertexShader={EARTH_VERTEX}
            fragmentShader={EARTH_FRAGMENT}
            uniforms={uniforms}
          />
        </mesh>
        <group ref={pin} visible={false}>
          <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.004}>
            <ringGeometry args={[0.05, 0.058, 48]} />
            <meshBasicMaterial
              ref={ringMaterial}
              color="#FFFDF5"
              transparent
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* A round pink sticker with a white die-cut edge, the same one the SPIN button is. */}
          <group ref={pinBody}>
            <mesh rotation-x={-Math.PI / 2} position-y={0.006}>
              <circleGeometry args={[0.046, 48]} />
              <meshBasicMaterial color="#FFFDF5" side={THREE.DoubleSide} />
            </mesh>
            <mesh rotation-x={-Math.PI / 2} position-y={0.008}>
              <circleGeometry args={[0.036, 48]} />
              <meshBasicMaterial color="#FF4D9D" side={THREE.DoubleSide} />
            </mesh>
          </group>
        </group>
      </group>
      <mesh scale={1.17}>
        <sphereGeometry args={[1, 64, 48]} />
        <shaderMaterial
          vertexShader={ATMOSPHERE_VERTEX}
          fragmentShader={ATMOSPHERE_FRAGMENT}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          transparent
          depthWrite={false}
        />
      </mesh>
    </>
  );
};

// Whether this browser can draw WebGL, checked once. Without it the spin still works; there's just no globe.
const webGl: { supported?: boolean } = {};

const canDrawWebGl = () => {
  if (webGl.supported === undefined) {
    const canvas = document.createElement('canvas');
    webGl.supported = Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  }

  return webGl.supported;
};

// SpinTrip's Earth (from its `src/globe/GlobeCanvas.tsx`), drawn with three.js. Loaded lazily, in the browser only, so
// three.js stays out of the first paint. It only draws while on screen. Decorative: the result line says where it landed.
export const GlobeCanvas = (props: { spin: GlobeSpin }) => {
  const [onScreen, setOnScreen] = useState(false);

  if (!canDrawWebGl()) {
    return null;
  }

  return (
    <div
      className="size-full"
      ref={(element) => {
        const observer = new IntersectionObserver((entries) => {
          setOnScreen(entries.some((entry) => entry.isIntersecting));
        });

        if (element) {
          observer.observe(element);
        }

        return () => {
          observer.disconnect();
        };
      }}
    >
      <Canvas
        flat
        dpr={[1, 2]}
        frameloop={onScreen ? 'always' : 'never'}
        camera={{ fov: FOV, near: 0.1, far: 400, position: [0, 2, 8] }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <Suspense fallback={null}>
          <Scene spin={props.spin} />
        </Suspense>
      </Canvas>
    </div>
  );
};
