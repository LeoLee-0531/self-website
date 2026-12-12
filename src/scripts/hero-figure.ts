import {
  BufferGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  Vector4,
  type Object3D,
  type SkinnedMesh,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

/**
 * Real-time character bust for the home hero.
 *
 * The model is authored with the top of the hair at y = 1 and the chest cut at
 * y = 0 (its hem runs on below that, out of frame), so every framing value
 * below is a fraction of that height. Names come from the model: materials
 * "face", "skin", "hair", "hoodie", "tips", "metal", "lens"; the "headJoint"
 * bone turns the head on the neck while the body stays; one pivot per eye.
 */

/**
 * Where the figure sits inside the poster image, as fractions of the poster's
 * height. The poster is a render of this same model, and the opening camera is
 * solved from the poster's box, so CSS alone decides the composition and the
 * swap does not jump.
 */
const POSTER_FIGURE = { top: 0.028, height: 0.6993 };

/**
 * Where the figure ends up: standing behind the next section's card.
 * travel: scroll distance of the move, as a fraction of the window height.
 * cut: height on the figure that meets the card's top edge.
 * headTop: distance from the section's top to the hair, in pixels.
 * inset: space between the sleeve and the card's right edge, in card widths.
 */
const DESK = { travel: 0.85, cut: 0.33, headTop: 36, inset: 0.05 };
const FIGURE_HALF_WIDTH = 0.53;
const DESK_QUERY = "(min-width: 1024px)";

// All angles are radians; the opening pose faces the visitor, like the poster.
// Behind the card the body opens towards the heading on the left, and without
// a pointer the eyes rest on the tiles (in figure heights from the eyes).
const DESK_BODY_YAW = -0.24;
const DESK_LOOK = { x: -0.42, y: -0.36 };
// The head drifts a little from side to side, so the figure also reads as 3D
// on touch screens.
const IDLE_YAW = 0.025;
// One quiet breath, in seconds: in, out, then a short rest.
const BREATH_IN = 1.7;
const BREATH_OUT = 2.4;
const BREATH_REST = 0.5;
// Middle of a cord end, mirrored for the other one. A few of its triangles sit
// in the model's skin meshes, so it moves as one piece wherever they are.
const CORD_END = new Vector3(0.057, 0.222, 0.197);
// Blinking: each upper lid is a skin shell just outside its eyeball that turns
// down about the eye's centre. Angles are the lid edge's drop below the eye's
// horizon, in degrees, measured on this model: the opening runs from 10° above
// to 26° below. Open, the lid hides under the brow skin. Shut, its edge sits
// 1° to 2° under the lower lid all along, so the lash line shows on the lower
// lid and the corners are covered. Measure again if the model changes.
const LID_OPEN = -14;
const LID_SHUT = 28;
// Lid shell radius, in eyeball radii: outside the painted lid shadow (1.011),
// under the skin around the opening.
const LID_RADIUS = 1.03;
// The lid wears the skin just above the eye from the face texture, squeezed
// to this share of its height so the brows stay out of it.
const LID_TEXTURE_SQUEEZE = 0.6;
// Shading over the texture, by degrees above the edge: the lash line (its
// width varies a little along the lid), a darker rim, then the shade where
// the lid meets the brow skin. The corners darken too, where it curves away.
const LID_LASH = { width: 2.2, vary: 1.2, shade: [0.08, 0.075, 0.08] };
const LID_SHADE: [number, number][] = [
  [4, 0.9],
  [9, 1],
  [25.5, 1],
  [46, 0.86],
];
// One blink, in seconds: a quick close, a moment shut, a slower open.
const BLINK_CLOSE = 0.09;
const BLINK_HOLD = 0.04;
const BLINK_OPEN = 0.2;
// Seconds between blinks, the first one included, and how often a blink comes
// as a pair.
const BLINK_GAP = { min: 2.5, max: 6.5 };
const DOUBLE_BLINK = { chance: 0.15, gap: 0.12 };
// The figure is alive from its first frame, and takes this long to follow the
// pointer at full speed, so the head never snaps. In seconds.
const WAKE_TIME = 0.6;
// Seconds for the drift to grow from the opening pose.
const IDLE_EASE_IN = 1.5;

// Looking at the pointer: the eyes aim at it exactly, the head takes a share of
// the turn plus whatever the eyes cannot reach.
// On the first screen the head tips down a little, towards the low camera.
const HEAD_REST_PITCH = 0.09;
const HEAD_SHARE_YAW = 0.42;
const HEAD_SHARE_PITCH = 0.3;
const HEAD_MAX_YAW = 0.6;
const HEAD_MAX_PITCH = 0.26;
// Limits keep the iris inside the lids.
const EYE_MAX_YAW = 0.48;
// The upper lid already covers part of it, so looking up has less room.
const EYE_MAX_DOWN = 0.26;
const EYE_MAX_UP = 0.13;
// How far in front of the eyes the pointer floats, as a fraction of the view.
const POINTER_DEPTH = 0.5;
// 1 crosses the eyes fully on a near pointer, 0 keeps them parallel.
const VERGENCE = 0.5;

// The key light dims with the room.
const KEY_LIGHT = 2.2;
const KEY_LIGHT_DESK = 1.7;

const FOV = 28;
const DPR_CAP = 2;

export type HeroFigureOptions = {
  stage: HTMLElement;
  /** Still render of the same model; its box defines the opening framing. */
  poster: HTMLElement;
  canvas: HTMLCanvasElement;
  modelUrl: string;
  /** Receives --hero-scroll, --hero-dusk and --hero-travel. */
  scrollRoot: HTMLElement;
  /** Card in the next section that the figure moves behind, if there is one. */
  desk: HTMLElement | null;
  reducedMotion: boolean;
  /** How many bytes of the model have arrived. */
  onProgress: (bytes: number) => void;
  onReady: () => void;
  onError: (error: unknown) => void;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const clampEyePitch = (v: number) => Math.min(EYE_MAX_DOWN, Math.max(-EYE_MAX_UP, v));
const clampAbs = (v: number, max: number) => Math.min(max, Math.max(-max, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (t: number) => t * t * (3 - 2 * t);
// Frame-rate independent exponential smoothing.
const damp = (current: number, target: number, lambda: number, dt: number) =>
  lerp(current, target, 1 - Math.exp(-lambda * dt));

/**
 * Cheap subsurface scattering: light bleeding red through the skin where the
 * key light falls off. Without it, skin reads as painted clay.
 */
function softenSkin(material: MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `#if NUM_DIR_LIGHTS > 0
        float keyFacing = dot(normal, directionalLights[0].direction);
        float bleed = smoothstep(-0.45, 0.1, keyFacing) * (1.0 - smoothstep(0.1, 0.65, keyFacing));
        outgoingLight += diffuseColor.rgb * vec3(0.17, 0.045, 0.025) * bleed;
        // Nostrils, brows and the hair edge are painted dark and must not shine.
        outgoingLight *= mix(0.3, 1.0, smoothstep(0.01, 0.06, dot(diffuseColor.rgb, vec3(0.333))));
      #endif
      #include <opaque_fragment>`,
    );
  };
}

/** How full the lungs are, 0 to 1. Starts empty, like the poster. */
function breathAt(time: number) {
  const t = Math.max(0, time) % (BREATH_IN + BREATH_OUT + BREATH_REST);
  return t < BREATH_IN ? easeInOut(t / BREATH_IN) : easeInOut(clamp01(1 - (t - BREATH_IN) / BREATH_OUT));
}

/** How far shut the lids are, 0 to 1, a given time into a blink. */
function blinkAt(time: number) {
  if (time < BLINK_CLOSE) return (time / BLINK_CLOSE) ** 2;
  if (time < BLINK_CLOSE + BLINK_HOLD) return 1;
  return (1 - clamp01((time - BLINK_CLOSE - BLINK_HOLD) / BLINK_OPEN)) ** 2;
}

const nextBlinkGap = () =>
  Math.random() < DOUBLE_BLINK.chance
    ? BLINK_CLOSE + BLINK_HOLD + BLINK_OPEN + DOUBLE_BLINK.gap
    : lerp(BLINK_GAP.min, BLINK_GAP.max, Math.random());

const findFace = (model: Object3D) => {
  let face: Mesh | undefined;
  model.traverse((child) => {
    if (!face && (child as Mesh).isMesh && ((child as Mesh).material as MeshStandardMaterial).name === "face") face = child as Mesh;
  });
  return face;
};

const smoothstep = (a: number, b: number, v: number) => easeInOut(clamp01((v - a) / (b - a)));

/**
 * The face texture around one eye, as a linear map from head space to texture
 * coordinates, fitted by least squares to the face's vertices near the eye.
 * Near the eyes the texture is projected from the front, so the fit is within
 * a few texels.
 */
function faceTextureNear(face: Mesh, head: Object3D, centre: Vector3, reach: number) {
  const toHead = new Matrix4().copy(head.matrixWorld).invert();
  const uv = face.geometry.attributes.uv;
  const p = new Vector3();
  // Normal equations for u and v over the terms x, y, z, 1.
  const ata = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  const atu = [0, 0, 0, 0];
  const atv = [0, 0, 0, 0];
  for (let i = 0; i < uv.count; i++) {
    face.getVertexPosition(i, p).applyMatrix4(face.matrixWorld).applyMatrix4(toHead);
    if (p.z < centre.z || p.distanceTo(centre) > reach) continue;
    const terms = [p.x, p.y, p.z, 1];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) ata[r][c] += terms[r] * terms[c];
      atu[r] += terms[r] * uv.getX(i);
      atv[r] += terms[r] * uv.getY(i);
    }
  }
  const solve = (rhs: number[]) => {
    const m = ata.map((row, r) => [...row, rhs[r]]);
    for (let i = 0; i < 4; i++) {
      const pivot = m.slice(i).reduce((best, row, k) => (Math.abs(row[i]) > Math.abs(m[best][i]) ? i + k : best), i);
      [m[i], m[pivot]] = [m[pivot], m[i]];
      for (let r = 0; r < 4; r++) {
        if (r === i) continue;
        const f = m[r][i] / m[i][i];
        for (let c = i; c < 5; c++) m[r][c] -= f * m[i][c];
      }
    }
    return m.map((row, i) => row[4] / row[i]);
  };
  const [ku, kv] = [solve(atu), solve(atv)];
  return (q: Vector3) => [
    ku[0] * q.x + ku[1] * q.y + ku[2] * q.z + ku[3],
    kv[0] * q.x + kv[1] * q.y + kv[2] * q.z + kv[3],
  ];
}

/**
 * The upper lid over one eye: the front top quarter of a sphere around the
 * eye's centre, with the open edge on its horizon. Turning it about x moves
 * the edge down; the edge stays lowest in the middle, like the lid's own line.
 * Its texture is the skin that sits over it while it is open, so closing
 * draws that skin down over the eye. Rows crowd towards the edge so the lash
 * line stays crisp.
 */
function makeLid(eye: Object3D, face: Mesh, material: MeshStandardMaterial) {
  const head = eye.parent!;
  const eyeball = eye.children.find((child) => (child as Mesh).isMesh) as Mesh;
  const pos = eyeball.geometry.attributes.position;
  const v = new Vector3();
  let eyeRadius = 0;
  for (let i = 0; i < pos.count; i++) {
    eyeRadius = Math.max(eyeRadius, v.fromBufferAttribute(pos, i).applyMatrix4(eyeball.matrix).length());
  }
  const radius = eyeRadius * LID_RADIUS;
  const textureAt = faceTextureNear(face, head, eye.position, eyeRadius * 2.2);
  const open = new Matrix4().makeRotationX((LID_OPEN * Math.PI) / 180);

  // Degrees above the edge; the shade stops all fall on a row.
  const rows = [0, 0.8, 1.6, 2.6, 4, 5.5, 7, 9, 12, 16, 21, 25.5, 30, 35, 40, 46, 56, 68, 80, 90];
  const columns = 48;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const shadeAt = (row: number) => {
    const next = LID_SHADE.findIndex(([at]) => at >= row);
    if (next <= 0) return LID_SHADE[next < 0 ? LID_SHADE.length - 1 : 0][1];
    const [[a, sa], [b, sb]] = [LID_SHADE[next - 1], LID_SHADE[next]];
    return lerp(sa, sb, (row - a) / (b - a));
  };
  const direction = (across: number, up: number) =>
    v.set(-Math.cos(across) * Math.cos(up), Math.sin(up), Math.sin(across) * Math.cos(up));
  for (const row of rows) {
    for (let c = 0; c <= columns; c++) {
      // From one side of the eye, across the front, to the other.
      const across = (c / columns) * Math.PI;
      direction(across, (row * Math.PI) / 180).multiplyScalar(radius);
      positions.push(v.x, v.y, v.z);
      // Where this point of the skin sits while the lid is open.
      direction(across, (row * LID_TEXTURE_SQUEEZE * Math.PI) / 180)
        .multiplyScalar(radius)
        .applyMatrix4(open)
        .add(eye.position);
      uvs.push(...textureAt(v));
      // A steady hash per column, 0 to 1, so the lash line is not ruled straight.
      const jitter = Math.abs((Math.sin(c * 12.9898 + eye.position.x * 78.233) * 43758.5453) % 1);
      const lashEnd = LID_LASH.width + LID_LASH.vary * (jitter - 0.5);
      const lash = 1 - smoothstep(lashEnd - 0.8, lashEnd + 1, row);
      const shade = shadeAt(row) * (0.8 + 0.2 * Math.sqrt(Math.sin(across)));
      colors.push(...LID_LASH.shade.map((dark) => lerp(shade, dark * (0.8 + 0.4 * jitter), lash)));
    }
  }
  for (let r = 0; r < rows.length - 1; r++) {
    for (let c = 0; c < columns; c++) {
      const a = r * (columns + 1) + c;
      const b = a + columns + 1;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  // A sphere's normals point straight out from its centre.
  geometry.setAttribute("normal", new Float32BufferAttribute(positions.map((p) => p / radius), 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);

  const lid = new Mesh(geometry, material);
  lid.name = `${eye.name}Lid`;
  lid.position.copy(eye.position);
  lid.receiveShadow = true;
  lid.frustumCulled = false;
  head.add(lid);
  return lid;
}

/**
 * Breathing moves only the clothes over the ribs: the shoulders rise and the
 * chest fills forwards and sideways, fading out before the collar so the neck
 * and head stay still. Distances are in figure heights. The push is always
 * outwards, so the undisturbed shadow map stays valid.
 */
function addBreathing(mesh: Mesh, breath: { value: number }) {
  const material = mesh.material as MeshStandardMaterial;
  const isCloth = material.name === "hoodie" || material.name === "tips";
  const isSkinned = (mesh as SkinnedMesh).isSkinnedMesh === true;
  // Skinning already puts vertices in figure space; other meshes have a scale.
  mesh.updateWorldMatrix(true, false);
  const { x, y, z } = new Vector3().setFromMatrixPosition(mesh.matrixWorld);
  const place = { value: new Vector4(x, y, z, isSkinned ? 1 : mesh.matrixWorld.getMaxScaleOnAxis()) };

  const before = material.onBeforeCompile;
  material.customProgramCacheKey = () => `breathing-${material.name}`;
  material.onBeforeCompile = (shader, gl) => {
    before.call(material, shader, gl);
    shader.uniforms.breath = breath;
    shader.uniforms.breathPlace = place;
    shader.uniforms.cordEnd = { value: CORD_END };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float breath;
        uniform vec4 breathPlace;
        uniform vec3 cordEnd;
        vec3 breathPush(vec3 p) {
          vec3 end = vec3(sign(p.x) * cordEnd.x, cordEnd.yz);
          ${material.name === "hoodie" ? "" : "if (distance(p, end) < 0.06) p = end;"}
          ${isCloth ? "" : "else return vec3(0.0);"}
          float shoulder = smoothstep(0.1, 0.3, abs(p.x)) * smoothstep(-0.35, 0.2, p.y);
          vec2 c = vec2(p.x, p.y - 0.2) / vec2(0.2, 0.16);
          float chest = exp(-dot(c, c));
          float front = smoothstep(-0.05, 0.12, p.z);
          float ribs = smoothstep(-0.3, 0.1, p.y) * (1.0 - smoothstep(0.3, 0.44, p.y));
          return breath * vec3(0.014 * p.x * ribs, 0.0085 * shoulder + 0.003 * chest, 0.016 * chest * front);
        }`,
      )
      .replace(
        "#include <skinning_vertex>",
        `#include <skinning_vertex>
        transformed += breathPush(transformed * breathPlace.w + breathPlace.xyz) / breathPlace.w;`,
      );
    if (material.name !== "hoodie") return;
    // Tilt the normals with the surface, so the light moves with the chest.
    shader.vertexShader = shader.vertexShader.replace(
      "#include <beginnormal_vertex>",
      `#include <beginnormal_vertex>
      vec3 breathAt = position * breathPlace.w + breathPlace.xyz;
      vec3 breathMove = breathPush(breathAt);
      objectNormal = normalize(objectNormal - vec3(
        dot(breathPush(breathAt + vec3(0.01, 0.0, 0.0)) - breathMove, objectNormal),
        dot(breathPush(breathAt + vec3(0.0, 0.01, 0.0)) - breathMove, objectNormal),
        dot(breathPush(breathAt + vec3(0.0, 0.0, 0.01)) - breathMove, objectNormal)
      ) / 0.01);`,
    );
  };
}

export function mountHeroFigure(opts: HeroFigureOptions) {
  const { stage, poster, canvas, modelUrl, scrollRoot, desk, reducedMotion } = opts;
  const deskQuery = window.matchMedia(DESK_QUERY);

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;
  pmrem.dispose();

  // Warm key from the upper left, stone bounce, and a cool rim that lifts the
  // dark hair off the background.
  scene.add(new HemisphereLight(new Color("#fff3e2"), new Color("#8d8172"), 0.75));

  const key = new DirectionalLight(new Color("#fff0df"), KEY_LIGHT);
  key.position.set(-1.5, 2.1, 2.3);
  key.target.position.set(0, 0.55, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 6;
  key.shadow.camera.left = -0.7;
  key.shadow.camera.right = 0.7;
  key.shadow.camera.top = 0.7;
  key.shadow.camera.bottom = -0.9;
  key.shadow.radius = 5;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.004;
  scene.add(key, key.target);

  const rim = new DirectionalLight(new Color("#bcd3da"), 2.4);
  rim.position.set(1.9, 1.5, -1.5);
  scene.add(rim);

  const figure = new Group();
  scene.add(figure);

  const camera = new PerspectiveCamera(FOV, 1, 0.05, 20);

  // ---- state -------------------------------------------------------------
  // Pointer position in the window, or null when there is nothing to look at.
  let pointer: { x: number; y: number } | null = null;
  const pose = { body: 0, yaw: 0, pitch: 0, vergence: 0 };
  // Where the figure looks, relative to the point between its eyes.
  const look = { x: 0, y: 0 };
  const eyes: Object3D[] = [];
  let head: Object3D | null = null;
  const eyeCentre = new Vector3();
  const aim = new Vector3();
  const ray = new Vector3();
  const breath = { value: 0 };
  const lids: Mesh[] = [];
  // In seconds of the figure's own clock; the opening frame is always open-eyed.
  let blinkStart = -Infinity;
  let nextBlink = nextBlinkGap();
  let scroll = 0;
  // Scroll distance of the move behind the card, 0 when there is none.
  let travel = 0;
  let width = 0;
  let height = 0;
  let visible = true;
  let running = false;
  let lastTime = 0;
  let elapsed = 0;
  let disposed = false;

  function resize() {
    const rect = stage.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    measureTravel();
    readScroll();
    requestFrame();
  }

  function measureTravel() {
    const longest = document.documentElement.scrollHeight - window.innerHeight;
    // On tall screens the move would outlast the Hero, and the stage would cover
    // the top of the next section.
    const room = scrollRoot.offsetHeight - stage.offsetHeight;
    travel = desk && deskQuery.matches && !reducedMotion ? Math.min(window.innerHeight * DESK.travel, longest, room) : 0;
    scrollRoot.style.setProperty("--hero-travel", `${Math.round(travel)}px`);
  }

  function readScroll() {
    const next = travel > 0 ? clamp01(-scrollRoot.getBoundingClientRect().top / travel) : 0;
    if (next !== scroll) {
      scroll = next;
      scrollRoot.style.setProperty("--hero-scroll", scroll.toFixed(3));
      scrollRoot.style.setProperty("--hero-dusk", easeInOut(scroll).toFixed(3));
      requestFrame();
    }
  }

  /**
   * A placement is the figure's size (pixels per figure height) and where the
   * point (0, DESK.cut) of the figure lands on the stage, in pixels.
   */
  function openPlacement() {
    const size = poster.offsetHeight * POSTER_FIGURE.height;
    const top = poster.offsetTop + poster.offsetHeight * POSTER_FIGURE.top;
    return { size, x: width / 2, y: top + size * (1 - DESK.cut) };
  }

  function deskPlacement(card: HTMLElement) {
    // Measured for the moment the move ends, when the stage starts to scroll on.
    const origin = scrollRoot.getBoundingClientRect().top + travel;
    const cardRect = card.getBoundingClientRect();
    const sectionTop = (card.closest("section") ?? card).getBoundingClientRect().top;
    const size = (cardRect.top - sectionTop - DESK.headTop) / (1 - DESK.cut);
    return {
      size,
      x: cardRect.right - cardRect.width * DESK.inset - size * FIGURE_HALF_WIDTH,
      y: cardRect.top - origin,
    };
  }

  /** Places the camera and returns the view height, in figure heights. */
  function applyCamera(k: number) {
    const place = openPlacement();
    if (k > 0 && desk) {
      const end = deskPlacement(desk);
      place.size = lerp(place.size, end.size, k);
      // Sideways first, so the sleeve clears the heading that scrolls in.
      place.x = lerp(place.x, end.x, 1 - (1 - k) ** 2);
      place.y = lerp(place.y, end.y, k);
    }
    const view = height / place.size;
    const centerX = (width / 2 - place.x) / place.size;
    const centerY = DESK.cut + (place.y - height / 2) / place.size;
    // The eye stays where the poster was rendered from; only the window it
    // looks through moves, so the figure keeps one perspective everywhere.
    const tan = Math.tan((FOV * Math.PI) / 360);
    const posterView = 1 / POSTER_FIGURE.height;
    const eyeY = 1 + (POSTER_FIGURE.top - 0.5) * posterView;
    const distance = posterView / 2 / tan;
    camera.position.set(0, eyeY, distance);
    const scale = camera.near / distance;
    const halfWidth = (view * camera.aspect) / 2;
    camera.projectionMatrix.makePerspective(
      (centerX - halfWidth) * scale,
      (centerX + halfWidth) * scale,
      (centerY + view / 2 - eyeY) * scale,
      (centerY - view / 2 - eyeY) * scale,
      camera.near,
      camera.far,
    );
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    return view;
  }

  /** Centre between the eyes, in world space, for the current pose. */
  function readEyeCentre() {
    eyeCentre.set(0, 0, 0);
    for (const eye of eyes) eyeCentre.add(eye.getWorldPosition(ray));
    eyeCentre.divideScalar(eyes.length);
  }

  /**
   * Advances the pose; returns whether another frame is needed. The opening
   * frame takes the resting pose at once, so it matches the poster.
   */
  function step(dt: number, opening = false) {
    const k = easeInOut(scroll);
    const view = applyCamera(k);
    key.intensity = lerp(KEY_LIGHT, KEY_LIGHT_DESK, k);
    if (!head || eyes.length === 0) return false;

    const idle = reducedMotion ? 0 : easeInOut(clamp01(elapsed / IDLE_EASE_IN));
    const sway = idle * Math.sin(elapsed * 0.55) * IDLE_YAW;
    const wake = easeInOut(clamp01(elapsed / WAKE_TIME));
    const follow = pointer !== null && !reducedMotion && !opening;
    const settle = (current: number, target: number, lambda: number) =>
      reducedMotion || opening ? target : damp(current, target, lambda * wake, dt);

    breath.value = reducedMotion ? 0 : breathAt(elapsed);
    if (!reducedMotion && !opening && elapsed >= nextBlink) {
      blinkStart = elapsed;
      nextBlink = elapsed + nextBlinkGap();
    }
    const shut = blinkAt(elapsed - blinkStart);
    for (const lid of lids) lid.rotation.x = (lerp(LID_OPEN, LID_SHUT, shut) * Math.PI) / 180;
    pose.body = settle(pose.body, DESK_BODY_YAW * k, 5);
    figure.rotation.y = pose.body;
    figure.updateMatrixWorld();
    readEyeCentre();

    // The pointer, on the plane of the eyes. Without one, look at the visitor,
    // and at the tiles once behind the card.
    let lookX = DESK_LOOK.x * k;
    let lookY = DESK_LOOK.y * k;
    if (pointer && follow) {
      const rect = stage.getBoundingClientRect();
      ray.set(((pointer.x - rect.left) / width) * 2 - 1, 1 - ((pointer.y - rect.top) / height) * 2, 0.5);
      ray.unproject(camera).sub(camera.position);
      const reach = (eyeCentre.z - camera.position.z) / ray.z;
      lookX = camera.position.x + ray.x * reach - eyeCentre.x;
      lookY = camera.position.y + ray.y * reach - eyeCentre.y;
    }
    look.x = settle(look.x, lookX, 16);
    look.y = settle(look.y, lookY, 16);
    const depth = view * POINTER_DEPTH;
    // The camera sits at chest height, so meeting the visitor's eye means
    // looking down to it; a level gaze would read as looking up.
    const toCamera = (depth * (camera.position.y - eyeCentre.y)) / (camera.position.z - eyeCentre.z);

    // Head: its share of the turn, then whatever is left over for the eyes.
    const wantYaw = Math.atan2(look.x, depth);
    const wantPitch = Math.atan2(-look.y, Math.hypot(look.x, depth));
    let headYaw = DESK_BODY_YAW * k + wantYaw * HEAD_SHARE_YAW + sway;
    headYaw += wantYaw - headYaw - clampAbs(wantYaw - headYaw, EYE_MAX_YAW);
    // The eyes alone drop to the camera; the head only helps past their limits.
    const eyePitch = Math.atan2(-look.y - toCamera, Math.hypot(look.x, depth));
    let headPitch = HEAD_REST_PITCH * (1 - k) + wantPitch * HEAD_SHARE_PITCH;
    headPitch += eyePitch - headPitch - clampEyePitch(eyePitch - headPitch);
    pose.yaw = settle(pose.yaw, clampAbs(headYaw - pose.body, HEAD_MAX_YAW), 5);
    pose.pitch = settle(pose.pitch, clampAbs(headPitch, HEAD_MAX_PITCH), 5);
    head.rotation.set(pose.pitch, pose.yaw, 0, "YXZ");
    head.updateMatrixWorld();
    readEyeCentre();

    // Eyes: solved against the head's real pose, so they stay on the pointer
    // while the head is still catching up.
    pose.vergence = settle(pose.vergence, follow ? VERGENCE : 0, 16);
    aim.set(eyeCentre.x + look.x, eyeCentre.y + look.y + toCamera, eyeCentre.z + depth);
    head.worldToLocal(aim);
    head.worldToLocal(eyeCentre);
    for (const eye of eyes) {
      ray.copy(aim).sub(eyeCentre);
      ray.x += (eyeCentre.x - eye.position.x) * pose.vergence;
      const yaw = clampAbs(Math.atan2(ray.x, ray.z), EYE_MAX_YAW);
      const pitch = clampEyePitch(Math.atan2(-ray.y, Math.hypot(ray.x, ray.z)));
      eye.rotation.set(pitch, yaw, 0, "YXZ");
    }

    // The idle motion needs every frame; a reduced-motion pose only renders on change.
    return !reducedMotion;
  }

  function frame(now: number) {
    if (disposed) return;
    const dt = Math.min(0.05, lastTime ? (now - lastTime) / 1000 : 0.016);
    lastTime = now;
    elapsed += dt;
    const keepGoing = step(dt);
    renderer.render(scene, camera);
    if (visible && keepGoing) {
      requestAnimationFrame(frame);
    } else {
      running = false;
      lastTime = 0;
    }
  }

  function requestFrame() {
    if (running || disposed || !visible) return;
    running = true;
    requestAnimationFrame(frame);
  }

  // ---- input -------------------------------------------------------------
  function onPointerMove(event: PointerEvent) {
    if (event.pointerType === "touch") return;
    pointer = { x: event.clientX, y: event.clientY };
    requestFrame();
  }

  function onPointerLeave() {
    pointer = null;
    requestFrame();
  }

  const resizeObserver = new ResizeObserver(resize);
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) requestFrame();
  });

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onPointerLeave);
  window.addEventListener("scroll", readScroll, { passive: true });
  resizeObserver.observe(stage);
  if (desk) resizeObserver.observe(desk);
  visibilityObserver.observe(stage);

  // ---- model -------------------------------------------------------------
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  loader
    .loadAsync(modelUrl, (event) => opts.onProgress(event.loaded))
    .then((gltf) => {
      if (disposed) return;
      const model = gltf.scene;
      model.traverse((child) => {
        const mesh = child as Mesh;
        if (mesh.isMesh) {
          const material = mesh.material as MeshStandardMaterial;
          // Lenses and the painted lid shadow are see-through.
          // A thin frame only leaves broken scratches in the shadow map.
          mesh.castShadow = !material.transparent && material.name !== "metal";
          mesh.receiveShadow = !material.transparent;
          // Bounds are measured in the resting pose; the figure is always in view.
          mesh.frustumCulled = false;
          if (material.name === "face" || material.name === "skin") {
            // The source art runs warm; the page light is warm already.
            material.color.setRGB(0.9, 0.96, 1);
            softenSkin(material);
          }
          // The job title can land on the cord ends; keep it readable there.
          if (material.name === "tips") material.color.setScalar(0.75);
          if (["hoodie", "tips", "skin", "face"].includes(material.name)) addBreathing(mesh, breath);
          for (const map of [material.map, material.normalMap]) {
            if (map) map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
          }
        }
        if (child.name === "eyeRPivot" || child.name === "eyeLPivot") eyes.push(child);
        if (child.name === "headJoint") head = child;
      });
      const face = findFace(model);
      if (face) {
        const skin = face.material as MeshStandardMaterial;
        const lidMaterial = new MeshStandardMaterial({
          name: "lid",
          map: skin.map,
          normalMap: skin.normalMap,
          normalScale: skin.normalScale,
          roughness: skin.roughness,
          vertexColors: true,
        });
        lidMaterial.color.copy(skin.color);
        softenSkin(lidMaterial);
        model.updateMatrixWorld(true);
        for (const eye of eyes) lids.push(makeLid(eye, face, lidMaterial));
      }
      figure.add(model);
      resize();
      readScroll();
      step(0, true);
      renderer.render(scene, camera);
      opts.onReady();
      requestFrame();
    })
    .catch((error) => {
      opts.onError(error);
      dispose();
    });

  function dispose() {
    disposed = true;
    window.removeEventListener("pointermove", onPointerMove);
    document.documentElement.removeEventListener("pointerleave", onPointerLeave);
    window.removeEventListener("scroll", readScroll);
    resizeObserver.disconnect();
    visibilityObserver.disconnect();
    renderer.dispose();
  }

  return { dispose };
}
