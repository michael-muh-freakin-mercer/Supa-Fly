// SpinTrip's Earth and atmosphere shaders, copied from its `src/globe/shaders.ts`: day and night maps lit by one sun,
// and a blur that smears the map while the globe spins fast.

export const EARTH_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;

  void main() {
    vUv = uv;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPosW = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

// Day/night Earth lit by a fixed sun. Motion blur is done in texture space: the globe only
// spins about its axis, so smearing samples along longitude (u) is an exact rotational blur.
export const EARTH_FRAGMENT = /* glsl */ `
  uniform sampler2D uDay;
  uniform sampler2D uNight;
  uniform vec3 uSun;
  uniform float uBlur;

  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;

  const int TAPS = 12;

  float noise(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }

  void main() {
    vec3 n = normalize(vNormalW);
    vec3 v = normalize(cameraPosition - vPosW);

    // Per-pixel jitter turns the banding of a 12-tap blur into fine grain.
    float jitter = noise(gl_FragCoord.xy) - 0.5;
    vec3 day = vec3(0.0);
    vec3 night = vec3(0.0);
    for (int i = 0; i < TAPS; i++) {
      float offset = ((float(i) + 0.5 + jitter) / float(TAPS) - 0.5) * uBlur;
      vec2 uv = vec2(vUv.x + offset, vUv.y);
      day += texture2D(uDay, uv).rgb;
      night += texture2D(uNight, uv).rgb;
    }
    day /= float(TAPS);
    night /= float(TAPS);

    float sun = dot(n, uSun);
    float daylight = smoothstep(-0.2, 0.3, sun);

    vec3 lit = day * (0.2 + 1.0 * clamp(sun, 0.0, 1.0));

    vec3 dark = day * 0.03 + night * vec3(1.0, 0.78, 0.5) * 1.5;
    vec3 color = mix(dark, lit, daylight);

    // Thin band of scattered light along the limb.
    float rim = pow(1.0 - max(dot(n, v), 0.0), 3.2);
    color += vec3(0.24, 0.48, 1.0) * rim * (0.2 + 0.8 * daylight);

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

export const ATMOSPHERE_VERTEX = /* glsl */ `
  varying vec3 vNormalV;
  varying vec3 vPosV;

  void main() {
    vNormalV = normalize(normalMatrix * normal);
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vPosV = view.xyz;
    gl_Position = projectionMatrix * view;
  }
`;

// Rendered on the inside (back faces) of a slightly larger sphere: brightest where it
// meets the planet's limb, fading to nothing at the shell's outer silhouette.
export const ATMOSPHERE_FRAGMENT = /* glsl */ `
  varying vec3 vNormalV;
  varying vec3 vPosV;

  void main() {
    float facing = dot(normalize(vNormalV), normalize(vPosV));
    float glow = pow(clamp(facing / 0.5, 0.0, 1.0), 2.3);
    vec3 color = mix(vec3(0.2, 0.4, 0.95), vec3(0.34, 0.6, 1.0), glow);
    gl_FragColor = vec4(color, glow * 0.95);
    #include <colorspace_fragment>
  }
`;
