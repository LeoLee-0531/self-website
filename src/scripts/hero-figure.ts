import {
  BufferGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  Matrix4,
  MeshBasicMaterial,
  Mesh,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Vector3,
  SpotLight,
  CanvasTexture,
  WebGLRenderer,
  Vector4,
  type Object3D,
  type SkinnedMesh,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { currentHoliday, type Holiday } from "./holidays";
import type { Wearer } from "./wear/shared";

// What the figure wears for each holiday, loaded only in its season.
const WEAR: Record<Holiday, () => Promise<{ wear: (wearer: Wearer) => void }>> = {
  christmas: () => import("./wear/santa-hat"),
  "lunar-new-year": () => import("./wear/scarf"),
  halloween: () => import("./wear/witch-hat"),
  "mid-autumn": () => import("./wear/pomelo-hat"),
};

/**
 * Real-time character bust for the home hero.
 *
 * The model is authored with the top of the hair at y = 1 and the chest cut at
 * y = 0 (its hem runs on below that, out of frame), so every framing value
 * below is a fraction of that height. Names come from the model: materials
 * "face", "skin", "hair", "hoodie", "hands", "metal", "lens"; one pivot per
 * eye; and the skeleton: "bodyJoint" > "spine" > "chest" > "headJoint", with
 * "shoulderL" > "armL" > "forearmL" > "handL" > "fingersL" > "fingerTipsL" and
 * "handL" > "thumbL" on the chest, and the same for R (L is the figure's own
 * left). The body runs down to mid-thigh. The four fingers of a hand are one
 * piece and bend together; only the thumb is separate.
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
// The figure is cut off this many pixels below the card's top edge.
const DESK_OVERLAP = 12;
const DESK_BODY_YAW = -0.24;
const DESK_LOOK = { x: -0.42, y: -0.36 };
// The head drifts a little from side to side, so the figure also reads as 3D
// on touch screens.
const IDLE_YAW = 0.025;
// After the last finger lifts, the eyes stay on that spot this long, in seconds.
const TOUCH_HOLD = 1.5;
// Tilting a phone turns the gaze the way the visitor moved relative to the
// screen, so the figure keeps eye contact. "full": degrees of tilt for the
// whole reach; "reach": how far the gaze then goes, in figure heights (like
// DESK_LOOK); "settle": how fast the resting angle follows the phone, per
// second, so a phone held still at any angle is looked at straight again;
// "moved": the share of the reach that counts as being moved (it cuts idle
// events short and stops wandering glances); "jump": a change in one reading
// this big, in degrees, is a wrap-around or a new grip and starts afresh.
const TILT = { full: 18, reach: 0.3, settle: 0.5, moved: 0.2, jump: 45 };
const touchScreen = window.matchMedia("(hover: none) and (pointer: coarse)");
// One quiet breath, in seconds: in, out, then a short rest.
const BREATH_IN = 1.7;
const BREATH_OUT = 2.4;
const BREATH_REST = 0.5;
// Now and then one breath is a deep one: the ribs fill this many breaths
// further and the whole ribcage rises (figure heights), carrying the shoulders
// and the head up with it and leaning back a little (the head tips forward by
// "chin" to stay level); the shoulders lift only slightly on their own
// (radians at the collarbone). All of it sinks back on a
// long breath out, the shoulders a touch below where they rest. Seconds; the
// first comes early.
const DEEP_BREATH = {
  in: 2.1,
  hold: 0.35,
  out: 3.1,
  depth: 2.6,
  lift: 0.012,
  shrug: 0.03,
  sink: 0.12,
  chin: -0.014,
  ribs: 0.028,
  first: { min: 9, max: 14 },
  gap: { min: 22, max: 48 },
};
// Left alone, the figure does something of its own now and then, one thing at
// a time and never the same twice running: it stretches its neck to each side,
// looks up and aside as if thinking, glances down at its own name (first
// screen only), or nods off and starts awake (only once nobody has moved the
// pointer for a while). Moving the pointer ends any of them at once. The arms
// stay out of it: a wave and a neck rub were tried and looked unnatural on
// this model. Seconds.
const IDLE_EVENT = {
  first: { min: 16, max: 24 },
  gap: { min: 14, max: 30 },
  still: 3,
  dozeAfter: 20,
  release: 6,
};
type IdleKind = "neck" | "think" | "name" | "doze" | "shift";
const IDLE_LENGTH: Record<IdleKind, number> = { neck: 6.3, think: 3.6, name: 2.9, doze: 6.6, shift: 2.4 };
// When the eyes shut for a moment during each, in seconds from its start.
const IDLE_BLINKS: Record<IdleKind, number[]> = { neck: [3.2], think: [2.45], name: [1.75], doze: [5.4, 5.75], shift: [0.5] };
// Shifting its weight, the figure settles on the other leg and stays there:
// the trunk leans this far, in radians.
const STANCE = 0.03;
// Middle of a cord end, mirrored for the other one. A few of its triangles sit
// in the model's skin meshes, so it moves as one piece wherever they are.
const CORD_END = new Vector3(0.055, 0.222, 0.2);
// Blinking: each upper lid is a skin shell just outside its eyeball that turns
// down about the eye's centre. Angles are the lid edge's drop below the eye's
// horizon, in degrees, measured on this model: the opening runs from 10° above
// to 20° below. Open, the lid hides under the brow skin. Shut, its edge sits
// 1° to 2° under the lower lid all along, so the lash line shows on the lower
// lid and the corners are covered. Measure again if the model changes.
const LID_OPEN = -15;
const LID_SHUT = 22;
// Where the lid's edge rests while the eyes look straight ahead: low enough to
// cover the top of the iris, as a heavy single lid does.
const LID_REST = -9;
// The share of the eye's turn down that the lid follows.
const LID_FOLLOW_DOWN = 0.35;
// The iris, as a share of its painted size.
const IRIS_SCALE = 0.88;
// Like a real one, the upper lid follows the eye down, degree for degree, once
// the eye turns more than this many degrees down in the head. At rest the eyes
// already look 3° down, to the low camera, and a wandering glance adds up to
// 4°; up to here the lid stays hidden, so the resting face is unchanged.
const LID_FOLLOW_FROM = 7.5;
// Lid shell radius, in eyeball radii: outside the painted lid shadow (1.011),
// under the skin around the opening.
const LID_RADIUS = 1.03;
// The lid wears the skin just above the eye from the face texture, squeezed
// to this share of its height so the brows stay out of it.
const LID_TEXTURE_SQUEEZE = 0.6;
// Shading over the texture, by degrees above the edge: the lash line (its
// width varies a little along the lid), a darker rim, then the shade where
// the lid meets the brow skin. The corners darken too, where it curves away.
const LID_LASH = { width: 3, vary: 1.2, shade: [0.08, 0.075, 0.08] };
// The lid's edge droops this many degrees more towards the corners, so it
// arcs like the eye opening. More would show at the corners while open.
const LID_ARC = 4;
// The shadow the lid's edge casts on the eyeball once it comes down: its
// darkness right under the edge, fading out over this many degrees, and how
// far the lid must have come down, in degrees, for it to show in full.
const LID_SHADOW = { darkness: 0.45, depth: 5, from: 4 };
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
// While the pointer rests or is away, the eyes wander in small quick jumps, as
// eyes do over a face; the head stays. Angles in radians: 1.8° to 4.6° to
// either side, up to 1.4° up and 4° down, often back to the middle. Jumps come
// 0.6 to 2.2 seconds apart once the pointer has been still for a second, and
// each settles in about 60 ms.
const GLANCE = {
  yaw: 0.08,
  up: 0.025,
  down: 0.07,
  home: 0.35,
  gap: { min: 0.6, max: 2.2 },
  still: 1,
  speed: 50,
};
// Now and then the glance is a longer look aside, 7° to 11° and a little
// down, and the next jump comes back. The head follows each glance slowly,
// by this share, while the eyes stay on the spot: eyes lead, the head turns
// after them over about a second, as people look around.
const LOOK_ASIDE = { chance: 0.25, yaw: { min: 0.12, max: 0.19 }, down: 0.05, hold: { min: 1.6, max: 3 } };
const HEAD_FOLLOW = { glance: 0.25, look: 0.55, speed: 2.5 };
// The head also nods and tilts a little over several seconds, as weight
// shifts while standing. Radians.
const IDLE_NOD = 0.012;
const IDLE_TILT = 0.014;
// The ribs turn with the head, by this share of the head's turn and more
// slowly, as a body does when it looks aside.
const CHEST_SHARE = 0.18;
// Standing weight drifts from one leg to the other over many seconds: the
// trunk leans this far, in radians, the ribs lean back by a share so the
// shoulders stay near level, and the head stays upright.
// The model is bound with its arms held out; at rest they hang by the body.
const ARM_DOWN = 0.27;
// The shoulders slope down from the neck by this much at rest; bound, they
// sit square, which reads as a box with the arms hanging straight.
const SHOULDER_SLOPE = 0.09;
const WEIGHT_SHIFT = 0.012;
const WEIGHT_SHIFT_RIBS = 0.6;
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

// Afternoon sun through a window: a warm key with crisp shadows, so the
// glasses and fringe draw on the face, and a cool sky fill in the shade. Both
// dim with the room.
const KEY_LIGHT = 2.6;
const KEY_LIGHT_DESK = 2;
// Light through the leaves of a tree outside the window: a spot from the
// key's side through a dappled cookie. Its narrow cone keeps the patches
// smaller than the face.
const LEAF_LIGHT = 7.5;
const LEAF_CONE = 0.12;
// The leaves sway in the wind, by up to this many metres at the figure, with
// slower gusts.
const LEAF_SWAY = 0.03;
// Now and then a cloud crosses the sun: it dims the light to this share and
// softens the shadows, over CLOUD_TIME seconds, 8 to 18 seconds apart.
const CLOUD = { dim: 0.45, soften: 5, time: 6.8, gap: { min: 8, max: 18 } };
const SHADOW_SOFTNESS = 2;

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
// An angle in degrees brought into -180 to 180.
const wrapDegrees = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;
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

// Middle of the left nostril and its half-sizes, in the model's bind pose.
const NOSTRIL = { at: new Vector3(0.021, 0.624, 0.208), size: new Vector3(0.0155, 0.019, 0.022) };

/**
 * The inside of the nostrils is painted as skin; seen from below, when the
 * head tips back, it has to be a dark hole.
 */
function darkenNostrils(mesh: SkinnedMesh) {
  const material = mesh.material as MeshStandardMaterial;
  const unpack = mesh.skeleton.boneInverses[0];
  const { x, y, z } = new Vector3().setFromMatrixPosition(unpack);
  const bind = { value: new Vector4(x, y, z, unpack.getMaxScaleOnAxis()) };
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${key}-nostrils`;
  material.onBeforeCompile = (shader, gl) => {
    before.call(material, shader, gl);
    shader.uniforms.nostrilBind = bind;
    shader.uniforms.nostrilAt = { value: NOSTRIL.at };
    shader.uniforms.nostrilSize = { value: NOSTRIL.size };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform vec4 nostrilBind;\nvarying vec3 vBindAt;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBindAt = position * nostrilBind.w + nostrilBind.xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 nostrilAt;\nuniform vec3 nostrilSize;\nvarying vec3 vBindAt;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float nostril = length((vec3(abs(vBindAt.x), vBindAt.yz) - nostrilAt) / nostrilSize);
        diffuseColor.rgb *= mix(0.08, 1.0, smoothstep(0.4, 1.0, nostril));`,
      );
  };
}

// The lower face, in the model's bind pose: nose and mouth sit `lift` higher,
// the mouth is narrower by the share `narrow`, and the jaw's corners stand
// `jaw` further out, each fading with distance from its middle.
const FACE_SHAPE = {
  lift: 0.008,
  features: { at: new Vector3(0, 0.585, 0.2), size: new Vector3(0.075, 0.07, 0.12) },
  narrow: 0.08,
  mouth: { at: new Vector3(0, 0.557, 0.2), size: new Vector3(0.07, 0.035, 0.12) },
  jaw: 0.005,
  corner: { at: new Vector3(0.085, 0.52, 0.1), size: new Vector3(0.06, 0.07, 0.12) },
};

/** Moves the skin of the lower face, texture and all, as FACE_SHAPE says. */
function reshapeFace(mesh: SkinnedMesh) {
  const material = mesh.material as MeshStandardMaterial;
  const unpack = mesh.skeleton.boneInverses[0];
  const { x, y, z } = new Vector3().setFromMatrixPosition(unpack);
  const bind = new Vector4(x, y, z, unpack.getMaxScaleOnAxis());
  const trial = import.meta.env.DEV ? (window as unknown as { __heroFace?: number[] }).__heroFace : undefined;
  const [lift, narrow, jaw] = trial ?? [FACE_SHAPE.lift, FACE_SHAPE.narrow, FACE_SHAPE.jaw];
  if (!lift && !narrow && !jaw) return;
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${key}-shape`;
  material.onBeforeCompile = (shader, gl) => {
    before.call(material, shader, gl);
    shader.uniforms.shapeBind = { value: bind };
    shader.uniforms.shapeBy = { value: new Vector3(lift, narrow, jaw) };
    for (const part of ["features", "mouth", "corner"] as const) {
      shader.uniforms[`${part}At`] = { value: FACE_SHAPE[part].at };
      shader.uniforms[`${part}Size`] = { value: FACE_SHAPE[part].size };
    }
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform vec4 shapeBind; uniform vec3 shapeBy;
        uniform vec3 featuresAt; uniform vec3 featuresSize; uniform vec3 mouthAt; uniform vec3 mouthSize; uniform vec3 cornerAt; uniform vec3 cornerSize;
        float shapeNear(vec3 p, vec3 at, vec3 size) { return 1.0 - smoothstep(0.0, 1.0, length((p - at) / size)); }`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec3 shapeFrom = position * shapeBind.w + shapeBind.xyz;
        vec3 shapeHalf = vec3(abs(shapeFrom.x), shapeFrom.yz);
        transformed.y += shapeBy.x * shapeNear(shapeFrom, featuresAt, featuresSize) / shapeBind.w;
        transformed.x -= shapeFrom.x * shapeBy.y * shapeNear(shapeFrom, mouthAt, mouthSize) / shapeBind.w;
        transformed.x += sign(shapeFrom.x) * shapeBy.z * shapeNear(shapeHalf, cornerAt, cornerSize) / shapeBind.w;`,
      );
  };
}

// The brows, mirrored: the middle of one in the face's bound space and how far
// its skin reaches. Raised, the middle goes up by `lift` and the skin around
// it follows less and less. `face` is the part of the head, around the point
// between the eyes, that the pointer has to enter for the brows to go up;
// they stay up for `hold` seconds and wait `rest` before the next time.
const BROW = {
  at: new Vector3(0.068, 0.73, 0.2),
  size: new Vector3(0.08, 0.032, 0.09),
  lift: 0.008,
  face: { x: 0.1, up: 0.1, down: 0.17 },
  up: 0.16,
  hold: 0.6,
  down: 0.45,
  rest: 1.5,
};

// How much of the painted brows stays: hairs less dark than `from` (as a share
// of the skin's brightness) go, the rest keeps the share `keep`; then the gain
// and blur level of the skin colour that replaces them.
const BROW_FADE: [number, number, number, number] = [0.5, 0.25, 1.1, 7.5];

/** Lets the brow skin slide up the forehead: `lift` is 0 at rest, 1 raised. */
function raiseBrows(mesh: SkinnedMesh, lift: { value: number }) {
  const material = mesh.material as MeshStandardMaterial;
  const unpack = mesh.skeleton.boneInverses[0];
  const { x, y, z } = new Vector3().setFromMatrixPosition(unpack);
  const bind = { value: new Vector4(x, y, z, unpack.getMaxScaleOnAxis()) };
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${key}-brows`;
  const trial = import.meta.env.DEV ? (window as unknown as { __heroBrow?: number[] }).__heroBrow : undefined;
  const at = trial ? new Vector3(trial[0], trial[1], trial[2]) : BROW.at;
  const size = trial ? new Vector3(trial[3], trial[4], trial[5]) : BROW.size;
  material.onBeforeCompile = (shader, gl) => {
    before.call(material, shader, gl);
    shader.uniforms.browBind = bind;
    shader.uniforms.browAt = { value: at };
    shader.uniforms.browSize = { value: size };
    shader.uniforms.browLift = lift;
    shader.uniforms.browReach = { value: trial ? trial[6] : BROW.lift };
    shader.uniforms.browTint = { value: trial ? trial[7] : 0 };
    const fade = import.meta.env.DEV ? (window as unknown as { __heroBrowFade?: number[] }).__heroBrowFade : undefined;
    shader.uniforms.browFade = { value: new Vector4(...(fade ?? BROW_FADE)) };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform vec4 browBind;\nuniform vec3 browAt;\nuniform vec3 browSize;\nuniform float browLift;\nuniform float browReach;\nvarying float vBrow;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec3 browFrom = position * browBind.w + browBind.xyz;
        vBrow = 1.0 - smoothstep(0.0, 1.0, length((vec3(abs(browFrom.x), browFrom.yz) - browAt) / browSize));
        transformed.y += browLift * browReach * vBrow / browBind.w;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float browTint;\nvarying float vBrow;")
      .replace("#include <common>", "#include <common>\nuniform vec4 browFade;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.0, 0.0), browTint * vBrow);
        #ifdef USE_MAP
          // Lighter, thinner brows: the skin around them, from a blurred copy of
          // the texture, replaces the sparse hairs at the edges and part of the rest.
          vec3 browSkin = textureLod(map, vMapUv, browFade.w).rgb * diffuse * browFade.z;
          float browSkinLum = dot(browSkin, vec3(0.333));
          float browDark = clamp((browSkinLum - dot(diffuseColor.rgb, vec3(0.333))) / max(browSkinLum, 0.001), 0.0, 1.0);
          float browKeep = smoothstep(browFade.x, browFade.x + 0.25, browDark) * browFade.y;
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(max(browSkin, diffuseColor.rgb), diffuseColor.rgb, browKeep), smoothstep(0.0, 0.35, vBrow) * step(0.02, browDark));
        #endif`,
      );
  };
}

/**
 * A deep breath, a given time in: how full the lungs are and how high the
 * shoulders sit, both 0 to 1. The shoulders let go faster than the air and
 * dip under their rest before they settle.
 */
function deepBreathAt(time: number) {
  const { in: rise, hold, out, sink } = DEEP_BREATH;
  if (time < 0 || time >= rise + hold + out) return { air: 0, shoulders: 0 };
  if (time < rise) {
    const air = easeInOut(time / rise);
    return { air, shoulders: air };
  }
  if (time < rise + hold) return { air: 1, shoulders: 1 };
  const u = (time - rise - hold) / out;
  const drop = easeInOut(clamp01(u / 0.6));
  const dip = Math.sin(Math.PI * clamp01((u - 0.35) / 0.65));
  return { air: 1 - easeInOut(u), shoulders: 1 - drop - sink * dip };
}

/** 0 to 1 between two moments, eased. */
function ramp(time: number, from: number, to: number) {
  return easeInOut(clamp01((time - from) / (to - from)));
}

/** Up between the first two moments, down again between the last two. */
function pulse(time: number, up: number, top: number, down: number, end: number) {
  return ramp(time, up, top) * (1 - ramp(time, down, end));
}

/**
 * What an idle event adds to the pose a given time in, in radians: the head
 * (pitch is down), the eyes on top of where they look, and how far the lids
 * close, 0 to 1. `side` is 1 or -1 and mirrors it.
 */
function idleEventAt(kind: IdleKind, time: number, side: number) {
  // sway: how far the trunk swings past its lean, radians.
  const add = { pitch: 0, yaw: 0, roll: 0, eyeYaw: 0, eyePitch: 0, lids: 0, sway: 0 };
  if (kind === "neck") {
    // Ear towards one shoulder, a hold, then the other; the eyes half close.
    const first = pulse(time, 0, 1.1, 2.3, 3.3);
    const second = pulse(time, 3.2, 4.2, 5.1, 6.2);
    add.roll = side * (0.2 * first - 0.17 * second);
    add.yaw = side * (0.05 * second - 0.06 * first);
    add.pitch = 0.03 * (first + second);
    add.lids = 0.32 * (first + second);
  } else if (kind === "think") {
    // The eyes go first, up and aside; the head follows and stays a while.
    const eyes = pulse(time, 0, 0.45, 2.4, 2.9);
    const head = pulse(time, 0.15, 1, 2.5, 3.5);
    add.eyePitch = -0.2 * eyes;
    add.eyeYaw = side * 0.3 * eyes;
    add.pitch = -0.09 * head;
    add.yaw = side * 0.1 * head;
    add.roll = -side * 0.03 * head;
  } else if (kind === "name") {
    // A look down at the name under the chin, and back to the visitor.
    const eyes = pulse(time, 0, 0.35, 1.7, 2.05);
    const head = pulse(time, 0.1, 0.8, 1.8, 2.8);
    add.eyePitch = 0.3 * eyes;
    add.eyeYaw = side * 0.03 * eyes;
    add.pitch = 0.1 * head;
  } else if (kind === "shift") {
    // The weight goes over to the other leg (the stance itself moves in the
    // pose); the trunk swings a little past where it will rest, and the head
    // dips as the weight comes off.
    add.sway = side * 0.008 * pulse(time, 0.5, 1.1, 1.3, 2.3);
    add.pitch = 0.025 * pulse(time, 0, 0.5, 0.7, 1.4);
  } else {
    // The lids grow heavy and the head sinks, catches itself once, sinks
    // further with the eyes shut, then starts awake a little too far.
    const droop = ramp(time, 0, 3.2);
    const asleep = ramp(time, 3.2, 3.8);
    const awake = ramp(time, 5, 5.16);
    const lift = ramp(time, 5, 5.3) * 1.15 - 0.15 * ramp(time, 5.3, 6);
    const sink = 0.1 * droop + 0.1 * ramp(time, 3, 4.6) + 0.05 * pulse(time, 2, 2.5, 2.6, 3);
    add.pitch = sink * (1 - lift);
    add.roll = side * 0.05 * droop * (1 - lift);
    add.eyePitch = 0.08 * droop * (1 - awake);
    add.lids = (0.7 * droop + 0.3 * asleep) * (1 - awake);
  }
  return add;
}

/** How full the lungs are, 0 to 1. Starts empty, like the poster. */
function breathAt(time: number) {
  const t = Math.max(0, time) % (BREATH_IN + BREATH_OUT + BREATH_REST);
  return t < BREATH_IN ? easeInOut(t / BREATH_IN) : easeInOut(clamp01(1 - (t - BREATH_IN) / BREATH_OUT));
}

/** How far shut the lids are, 0 to 1, a given time into a blink. */
/**
 * Sunlight through leaves: soft bright patches on a dim field, the same every
 * visit.
 */
function leafCookie() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, 512, 512);
  g.filter = "blur(5px)";
  g.fillStyle = "rgba(255, 255, 255, 0.12)";
  g.fillRect(0, 0, 512, 512);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(255, 255, 255, ${0.7 + random() * 0.3})`;
    g.beginPath();
    g.ellipse(random() * 512, random() * 512, 12 + random() * 30, 8 + random() * 16, random() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  return new CanvasTexture(canvas);
}

/** How far a cloud covers the sun, 0 to 1, this many seconds after it starts. */
function cloudAt(time: number) {
  const t = time / CLOUD.time;
  return smoothstep(0, 0.32, t) * (1 - smoothstep(0.62, 1, t));
}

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
      const droop = LID_ARC * (1 - Math.sin(across));
      direction(across, ((row - droop * (1 - row / 90)) * Math.PI) / 180).multiplyScalar(radius);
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

  // The edge's shadow: a dark band on the eyeball just under the edge, between
  // the eyeball's painted shading and the lid.
  const band: number[] = [];
  const bandAlpha: number[] = [];
  const bandIndex: number[] = [];
  const bandRows = [0, 1, 2.5, 4, LID_SHADOW.depth];
  const bandRadius = eyeRadius * 1.02;
  for (const below of bandRows) {
    for (let c = 0; c <= columns; c++) {
      const across = (c / columns) * Math.PI;
      const droop = LID_ARC * (1 - Math.sin(across));
      direction(across, (-(below + droop) * Math.PI) / 180).multiplyScalar(bandRadius);
      band.push(v.x, v.y, v.z);
      bandAlpha.push(0, 0, 0, (1 - smoothstep(0, LID_SHADOW.depth, below)) * Math.sin(across));
    }
  }
  for (let r = 0; r < bandRows.length - 1; r++) {
    for (let c = 0; c < columns; c++) {
      const a = r * (columns + 1) + c;
      const b = a + columns + 1;
      bandIndex.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const shadowGeometry = new BufferGeometry();
  shadowGeometry.setAttribute("position", new Float32BufferAttribute(band, 3));
  shadowGeometry.setAttribute("color", new Float32BufferAttribute(bandAlpha, 4));
  shadowGeometry.setIndex(bandIndex);
  const shadow = new Mesh(
    shadowGeometry,
    new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, opacity: 0 }),
  );
  shadow.frustumCulled = false;
  shadow.visible = false;
  lid.add(shadow);
  return { lid, shadow };
}

/**
 * Breathing moves only the clothes over the ribs: the shoulders rise and the
 * chest fills forwards and sideways, fading out before the collar so the neck
 * and head stay still. Distances are in figure heights. The push is always
 * outwards, so the undisturbed shadow map stays valid.
 */
function addBreathing(mesh: Mesh, breath: { value: number }, deepAir: { value: number }, worn = false) {
  const material = mesh.material as MeshStandardMaterial;
  // Something worn over the hoodie (a scarf) moves out with the cloth under it.
  const isCloth = worn || material.name === "hoodie" || material.name === "tips";
  const isSkinned = (mesh as SkinnedMesh).isSkinnedMesh === true;
  // Skinning already puts vertices in figure space; other meshes have a scale.
  mesh.updateWorldMatrix(true, false);
  const { x, y, z } = new Vector3().setFromMatrixPosition(mesh.matrixWorld);
  const place = { value: new Vector4(x, y, z, isSkinned ? 1 : mesh.matrixWorld.getMaxScaleOnAxis()) };
  // A skinned mesh stores packed positions; the root joint's bind matrix
  // unpacks them into figure space (the root sits at the origin).
  const unpack = isSkinned ? (mesh as SkinnedMesh).skeleton.boneInverses[0] : mesh.matrixWorld;
  const { x: bx, y: by, z: bz } = new Vector3().setFromMatrixPosition(unpack);
  const bind = { value: new Vector4(bx, by, bz, unpack.getMaxScaleOnAxis()) };

  const before = material.onBeforeCompile;
  material.customProgramCacheKey = () => `breathing-${material.name}`;
  material.onBeforeCompile = (shader, gl) => {
    before.call(material, shader, gl);
    shader.uniforms.breath = breath;
    shader.uniforms.breathDeep = deepAir;
    shader.uniforms.breathPlace = place;
    shader.uniforms.breathBind = bind;
    shader.uniforms.cordEnd = { value: CORD_END };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float breath;
        uniform float breathDeep;
        uniform vec4 breathPlace;
        uniform vec4 breathBind;
        uniform vec3 cordEnd;
        vec3 breathPush(vec3 p) {
          vec3 end = vec3(sign(p.x) * cordEnd.x, cordEnd.yz);
          ${material.name === "hoodie" || worn ? "" : "if (distance(p, end) < 0.06) p = end;"}
          ${isCloth ? "" : "else return vec3(0.0);"}
          float shoulder = smoothstep(0.1, 0.3, abs(p.x)) * smoothstep(-0.35, 0.2, p.y);
          vec2 c = vec2(p.x, p.y - 0.2) / vec2(0.2, 0.16);
          float chest = exp(-dot(c, c));
          float front = smoothstep(-0.05, 0.12, p.z);
          float ribs = smoothstep(-0.3, 0.1, p.y) * (1.0 - smoothstep(0.3, 0.44, p.y));
          // A deep breath fills the ribs further; the skeleton lifts the shoulders for it.
          vec3 fill = vec3(0.014 * p.x * ribs, 0.003 * chest, 0.016 * chest * front);
          return (breath + breathDeep) * fill + breath * vec3(0.0, 0.0085 * shoulder, 0.0);
        }`,
      )
      .replace(
        "#include <skinning_vertex>",
        worn
          ? // Worn on a turned joint: go to figure space and back with the whole matrix.
            `#include <skinning_vertex>
        transformed += inverse(mat3(modelMatrix)) * breathPush((modelMatrix * vec4(transformed, 1.0)).xyz);`
          : `#include <skinning_vertex>
        transformed += breathPush(transformed * breathPlace.w + breathPlace.xyz) / breathPlace.w;`,
      );
    if (material.name !== "hoodie") return;
    // Tilt the normals with the surface, so the light moves with the chest.
    shader.vertexShader = shader.vertexShader.replace(
      "#include <beginnormal_vertex>",
      `#include <beginnormal_vertex>
      vec3 breathAt = position * breathBind.w + breathBind.xyz;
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
  // Fetched next to the model; the figure goes on without it if it fails.
  const holiday = currentHoliday();
  const dressing = holiday ? WEAR[holiday]().then(({ wear }) => wear, () => null) : Promise.resolve(null);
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
  scene.environmentIntensity = 0.4;
  pmrem.dispose();

  // Sun from the upper left, sky fill and a warm bounce off the floor, and a
  // warm rim that lifts the dark hair off the background.
  scene.add(new HemisphereLight(new Color("#e6eef5"), new Color("#7d6a58"), 0.75));

  const key = new DirectionalLight(new Color("#ffe2bd"), KEY_LIGHT);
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
  key.shadow.radius = SHADOW_SOFTNESS;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.004;
  scene.add(key, key.target);

  const rim = new DirectionalLight(new Color("#ffe0b8"), 2);
  rim.position.set(1.9, 1.5, -1.5);
  scene.add(rim);

  const leaves = new SpotLight(new Color("#ffd59c"), LEAF_LIGHT, 8, LEAF_CONE, 0.5, 0);
  leaves.position.copy(key.position);
  leaves.target.position.copy(key.target.position);
  leaves.map = leafCookie();
  // The cookie is drawn through the light's shadow map.
  leaves.castShadow = true;
  leaves.shadow.mapSize.set(1024, 1024);
  leaves.shadow.bias = -0.0004;
  leaves.shadow.normalBias = 0.004;
  leaves.shadow.radius = 1.5;
  scene.add(leaves, leaves.target);

  const figure = new Group();
  scene.add(figure);

  const camera = new PerspectiveCamera(FOV, 1, 0.05, 20);

  // ---- state -------------------------------------------------------------
  // Pointer position in the window, or null when there is nothing to look at.
  let pointer: { x: number; y: number } | null = null;
  const pose = { body: 0, yaw: 0, pitch: 0, vergence: 0, chest: 0, headTurn: 0 };
  const rig: Record<string, Object3D> = {};
  // Where the figure looks, relative to the point between its eyes.
  const look = { x: 0, y: 0 };
  const eyes: Object3D[] = [];
  let head: Object3D | null = null;
  const eyeCentre = new Vector3();
  const aim = new Vector3();
  const ray = new Vector3();
  const breath = { value: 0 };
  const deepAir = { value: 0 };
  const browLift = { value: 0 };
  // When the brows last went up, and whether the pointer is on the face.
  let browStart = -Infinity;
  let onFace = false;
  const lids: { lid: Mesh; shadow: Mesh }[] = [];
  // In seconds of the figure's own clock; the opening frame is always open-eyed.
  let blinkStart = -Infinity;
  let nextBlink = nextBlinkGap();
  // Quiet breaths run on their own clock, which a deep breath pauses.
  let breathClock = 0;
  let deepStart = -Infinity;
  let chestRest = 0;
  // The idle event that is running, if any. `hold` falls to 0 when the pointer cuts it short.
  let idleEvent: { kind: IdleKind; start: number; side: number; hold: number; cut: boolean; blinks: number } | null = null;
  let lastIdle: IdleKind | null = null;
  let nextIdle = lerp(IDLE_EVENT.first.min, IDLE_EVENT.first.max, Math.random());
  let stillFor = 0;
  // Which leg carries the weight: the lean the trunk is heading for, and where it is.
  let stanceTo = 0;
  let stance = 0;
  let clipped = 0;
  let nextDeep = lerp(DEEP_BREATH.first.min, DEEP_BREATH.first.max, Math.random());
  let cloudStart = -Infinity;
  let nextCloud = lerp(CLOUD.gap.min, CLOUD.gap.max, Math.random());
  // Where the eyes have wandered to, and where they are jumping, in radians.
  const glance = { x: 0, y: 0, toX: 0, toY: 0, headX: 0, headY: 0, toHeadX: 0, toHeadY: 0, back: false };
  let nextGlance = GLANCE.gap.max;
  let pointerMoved = false;
  let sinceMove = Infinity;
  // Phone tilt in degrees on the screen's own axes: the latest reading, the
  // angle it is held at, and the gaze that makes (-1 to 1 of TILT.reach).
  const tiltNow = { x: 0, y: 0 };
  const tiltRest = { x: 0, y: 0 };
  const tiltLook = { x: 0, y: 0 };
  let tiltSeen = false;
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
    // Only the part above the card shows: the card hides the trunk, and the
    // hands would hang out under it.
    const cut = travel > 0 && desk ? Math.round(stage.getBoundingClientRect().bottom - desk.getBoundingClientRect().top - DESK_OVERLAP) : 0;
    if (cut !== clipped) {
      clipped = cut;
      canvas.style.clipPath = cut > 0 ? `inset(0 0 ${cut}px 0)` : "";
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

  function startIdle(kind: IdleKind) {
    // A shift of weight always goes to the other leg.
    const side = kind === "shift" ? (stanceTo > 0 ? -1 : 1) : Math.random() < 0.5 ? -1 : 1;
    if (kind === "shift") stanceTo = side * STANCE;
    idleEvent = { kind, start: elapsed, side, hold: 1, cut: false, blinks: 0 };
    lastIdle = kind;
    if (import.meta.env.DEV) console.debug(`hero idle: ${kind} at ${elapsed.toFixed(1)}s`);
  }
  // For checking an event without waiting for it: __heroIdle("doze") in the console.
  if (import.meta.env.DEV) (window as unknown as { __heroIdle?: (kind: IdleKind) => void }).__heroIdle = startIdle;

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
    const room = lerp(1, KEY_LIGHT_DESK / KEY_LIGHT, k);
    if (!reducedMotion && !opening && elapsed >= nextCloud) {
      cloudStart = elapsed;
      nextCloud = elapsed + CLOUD.time + lerp(CLOUD.gap.min, CLOUD.gap.max, Math.random());
    }
    const cloud = cloudAt(elapsed - cloudStart);
    key.intensity = KEY_LIGHT * room * (1 - CLOUD.dim * cloud);
    key.shadow.radius = SHADOW_SOFTNESS + CLOUD.soften * cloud;
    leaves.intensity = LEAF_LIGHT * room * (1 - 1.3 * CLOUD.dim * cloud);
    if (!reducedMotion) {
      const t = elapsed;
      const gust = 0.55 + 0.45 * Math.sin(t * 0.45) * Math.sin(t * 0.17 + 1);
      const swayX = Math.sin(t * 1.3) + 0.6 * Math.sin(t * 2.9 + 1) + 0.3 * Math.sin(t * 5.3 + 2);
      const swayY = Math.sin(t * 1.1 + 2) + 0.5 * Math.sin(t * 3.4);
      leaves.target.position.set(key.target.position.x + LEAF_SWAY * swayX * gust, key.target.position.y + 0.6 * LEAF_SWAY * swayY * gust, key.target.position.z);
      leaves.target.updateMatrixWorld();
    }
    if (!head || eyes.length === 0) return false;

    const idle = reducedMotion ? 0 : easeInOut(clamp01(elapsed / IDLE_EASE_IN));
    const sway = idle * Math.sin(elapsed * 0.55) * IDLE_YAW;
    const wake = easeInOut(clamp01(elapsed / WAKE_TIME));
    const follow = pointer !== null && !reducedMotion && !opening;
    const settle = (current: number, target: number, lambda: number) =>
      reducedMotion || opening ? target : damp(current, target, lambda * wake, dt);

    // A deep breath takes the place of a quiet one, from empty lungs to empty lungs.
    const cycle = BREATH_IN + BREATH_OUT + BREATH_REST;
    const deepLength = DEEP_BREATH.in + DEEP_BREATH.hold + DEEP_BREATH.out;
    let deep = deepBreathAt(elapsed - deepStart);
    if (elapsed - deepStart >= deepLength) {
      const before = breathClock % cycle;
      breathClock += dt;
      if (!reducedMotion && !opening && !idleEvent && elapsed >= nextDeep && breathClock % cycle < before) {
        breathClock -= breathClock % cycle;
        deepStart = elapsed;
        nextDeep = elapsed + deepLength + lerp(DEEP_BREATH.gap.min, DEEP_BREATH.gap.max, Math.random());
        deep = deepBreathAt(0);
      }
    } else if (elapsed - deepStart >= DEEP_BREATH.in + DEEP_BREATH.hold && blinkStart < deepStart) {
      // The eyes close for a moment as the air goes out.
      blinkStart = elapsed;
      nextBlink = elapsed + nextBlinkGap();
    }
    if (reducedMotion) deep = { air: 0, shoulders: 0 };
    breath.value = reducedMotion ? 0 : breathAt(breathClock);
    deepAir.value = DEEP_BREATH.depth * deep.air;
    if (!reducedMotion && !opening && elapsed >= nextBlink) {
      blinkStart = elapsed;
      nextBlink = elapsed + nextBlinkGap();
    }
    const shut = blinkAt(elapsed - blinkStart);

    // Phone tilt: the resting angle follows the phone, and what is left is the gaze.
    if (tiltSeen) {
      const follows = 1 - Math.exp(-TILT.settle * dt);
      tiltRest.x += (tiltNow.x - tiltRest.x) * follows;
      tiltRest.y += (tiltNow.y - tiltRest.y) * follows;
      tiltLook.x = clampAbs((tiltNow.x - tiltRest.x) / TILT.full, 1);
      tiltLook.y = clampAbs((tiltNow.y - tiltRest.y) / TILT.full, 1);
    }
    const tilted = Math.hypot(tiltLook.x, tiltLook.y) > TILT.moved;
    if (tilted) pointerMoved = true;
    if (pointerMoved) sinceMove = 0;
    else sinceMove += dt;
    // Idle events: one at a time, between deep breaths, and only when left alone.
    stillFor = pointerMoved ? 0 : stillFor + dt;
    const breathing = elapsed - deepStart < deepLength;
    const settled = k < 0.02 || k > 0.98;
    if (idleEvent) {
      if (pointerMoved || !settled) idleEvent.cut = true;
      if (idleEvent.cut) idleEvent.hold = damp(idleEvent.hold, 0, IDLE_EVENT.release, dt);
      const time = elapsed - idleEvent.start;
      const blinks = IDLE_BLINKS[idleEvent.kind];
      if (!idleEvent.cut && idleEvent.blinks < blinks.length && time >= blinks[idleEvent.blinks]) {
        idleEvent.blinks += 1;
        blinkStart = elapsed;
        nextBlink = elapsed + nextBlinkGap();
      }
      if (time >= IDLE_LENGTH[idleEvent.kind] || (idleEvent.cut && idleEvent.hold < 0.01)) {
        idleEvent = null;
        nextIdle = elapsed + lerp(IDLE_EVENT.gap.min, IDLE_EVENT.gap.max, Math.random());
        // The next deep breath keeps its distance.
        nextDeep = Math.max(nextDeep, elapsed + 4);
      }
    } else if (!reducedMotion && !opening && !breathing && settled && elapsed >= nextIdle && stillFor >= IDLE_EVENT.still) {
      const kinds: IdleKind[] = ["neck", "think", "shift"];
      if (k < 0.02) kinds.push("name");
      if (stillFor >= IDLE_EVENT.dozeAfter) kinds.push("doze");
      const choice = kinds.filter((kind) => kind !== lastIdle);
      startIdle(choice[Math.floor(Math.random() * choice.length)]);
    }
    const extra = idleEvent ? idleEventAt(idleEvent.kind, elapsed - idleEvent.start, idleEvent.side) : null;
    const extraHold = idleEvent ? idleEvent.hold : 0;
    pointerMoved = false;
    const wander = !idleEvent && !reducedMotion && !opening && ((pointer === null && !tilted) || sinceMove > GLANCE.still);
    if (!wander) {
      glance.toX = glance.toY = glance.toHeadX = glance.toHeadY = 0;
      glance.back = false;
      nextGlance = elapsed + GLANCE.gap.min;
    } else if (elapsed >= nextGlance) {
      const home = glance.back || Math.random() < GLANCE.home;
      const aside = !home && Math.random() < LOOK_ASIDE.chance;
      const side = Math.random() < 0.5 ? -1 : 1;
      if (home) {
        glance.toX = glance.toY = 0;
      } else if (aside) {
        glance.toX = side * lerp(LOOK_ASIDE.yaw.min, LOOK_ASIDE.yaw.max, Math.random());
        glance.toY = lerp(0, LOOK_ASIDE.down, Math.random());
      } else {
        glance.toX = side * GLANCE.yaw * lerp(0.4, 1, Math.random());
        glance.toY = lerp(-GLANCE.up, GLANCE.down, Math.random());
      }
      const share = aside ? HEAD_FOLLOW.look : HEAD_FOLLOW.glance;
      glance.toHeadX = glance.toX * share;
      glance.toHeadY = glance.toY * share;
      glance.back = aside;
      const hold = aside ? LOOK_ASIDE.hold : GLANCE.gap;
      nextGlance = elapsed + lerp(hold.min, hold.max, Math.random());
    }
    glance.x = damp(glance.x, glance.toX, GLANCE.speed, dt);
    glance.y = damp(glance.y, glance.toY, GLANCE.speed, dt);
    glance.headX = damp(glance.headX, glance.toHeadX, HEAD_FOLLOW.speed, dt);
    glance.headY = damp(glance.headY, glance.toHeadY, HEAD_FOLLOW.speed, dt);
    const nod = idle * IDLE_NOD * (Math.sin(elapsed * 0.37 + 1) + 0.5 * Math.sin(elapsed * 0.83));
    const tilt = idle * IDLE_TILT * (Math.sin(elapsed * 0.29 + 2) + 0.4 * Math.sin(elapsed * 0.71));
    pose.body = settle(pose.body, DESK_BODY_YAW * k, 5);
    figure.rotation.y = pose.body;
    // The trunk: the ribs turn after the head, and weight drifts between the legs.
    pose.chest = settle(pose.chest, CHEST_SHARE * pose.headTurn, 2.5);
    stance = reducedMotion ? 0 : damp(stance, stanceTo, 2.2, dt);
    const lean = idle * WEIGHT_SHIFT * (Math.sin(elapsed * 0.23 + 0.5) + 0.4 * Math.sin(elapsed * 0.51)) + stance + (extra ? extra.sway * extraHold : 0);
    const ribs = (1 - WEIGHT_SHIFT_RIBS) * lean;
    rig.spine?.rotation.set(0, 0, lean);
    rig.chest?.rotation.set(-DEEP_BREATH.ribs * deep.air, pose.chest, -WEIGHT_SHIFT_RIBS * lean);
    if (rig.chest) rig.chest.position.y = chestRest + DEEP_BREATH.lift * deep.air;
    const shrug = DEEP_BREATH.shrug * deep.shoulders - SHOULDER_SLOPE;
    rig.shoulderL?.rotation.set(0, 0, shrug);
    rig.shoulderR?.rotation.set(0, 0, -shrug);
    // The arms hang plumb whatever the ribs and the shoulders do.
    rig.armL?.rotation.set(0, 0, -ARM_DOWN - ribs - shrug);
    rig.armR?.rotation.set(0, 0, ARM_DOWN - ribs + shrug);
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
    } else if (!reducedMotion && !opening) {
      // No finger or pointer: a tilted phone moves the gaze instead.
      lookX += tiltLook.x * TILT.reach * (1 - k);
      lookY += tiltLook.y * TILT.reach * (1 - k);
    }
    // The pointer coming onto the face raises the brows for a moment.
    const facing = pointer !== null && follow && k < 0.02 && Math.abs(lookX) < BROW.face.x && lookY < BROW.face.up && lookY > -BROW.face.down;
    if (facing && !onFace && elapsed - browStart > BROW.up + BROW.hold + BROW.down + BROW.rest) {
      browStart = elapsed;
      if (import.meta.env.DEV) console.debug(`hero brows: up at ${elapsed.toFixed(1)}s`);
    }
    onFace = facing;
    const trialLift = import.meta.env.DEV ? (window as unknown as { __heroBrowUp?: number }).__heroBrowUp : undefined;
    browLift.value = trialLift ?? pulse(elapsed - browStart, 0, BROW.up, BROW.up + BROW.hold, BROW.up + BROW.hold + BROW.down);
    look.x = settle(look.x, lookX, 16);
    look.y = settle(look.y, lookY, 16);
    const depth = view * POINTER_DEPTH;
    // The camera sits at chest height, so meeting the visitor's eye means
    // looking down to it; a level gaze would read as looking up.
    const toCamera = (depth * (camera.position.y - eyeCentre.y)) / (camera.position.z - eyeCentre.z);

    // Head: its share of the turn, then whatever is left over for the eyes.
    const wantYaw = Math.atan2(look.x, depth);
    const wantPitch = Math.atan2(-look.y, Math.hypot(look.x, depth));
    // A wandering glance turns the head too; the eyes below keep their spot.
    let headYaw = DESK_BODY_YAW * k + wantYaw * HEAD_SHARE_YAW + sway + glance.headX;
    headYaw += wantYaw - headYaw - clampAbs(wantYaw - headYaw, EYE_MAX_YAW);
    // The eyes alone drop to the camera; the head only helps past their limits.
    const eyePitch = Math.atan2(-look.y - toCamera, Math.hypot(look.x, depth));
    let headPitch = HEAD_REST_PITCH * (1 - k) + wantPitch * HEAD_SHARE_PITCH + glance.headY + nod - DEEP_BREATH.chin * deep.air;
    headPitch += eyePitch - headPitch - clampEyePitch(eyePitch - headPitch);
    // What the head wants over the body; the ribs take their share of it.
    pose.headTurn = clampAbs(headYaw - pose.body, HEAD_MAX_YAW);
    pose.yaw = settle(pose.yaw, pose.headTurn - pose.chest, 5);
    pose.pitch = settle(pose.pitch, clampAbs(headPitch, HEAD_MAX_PITCH), 5);
    head.rotation.set(
      pose.pitch + (extra ? extra.pitch * extraHold : 0),
      pose.yaw + (extra ? extra.yaw * extraHold : 0),
      tilt - ribs + (extra ? extra.roll * extraHold : 0),
      "YXZ",
    );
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
      const yaw = clampAbs(Math.atan2(ray.x, ray.z) + glance.x + (extra ? extra.eyeYaw * extraHold : 0), EYE_MAX_YAW);
      const pitch = clampEyePitch(Math.atan2(-ray.y, Math.hypot(ray.x, ray.z)) + glance.y + (extra ? extra.eyePitch * extraHold : 0));
      eye.rotation.set(pitch, yaw, 0, "YXZ");
    }
    // Each lid rests where its eye lets it, and a blink shuts it from there.
    lids.forEach(({ lid, shadow }, i) => {
      const trialEye = import.meta.env.DEV ? (window as unknown as { __heroEye?: { rest?: number } }).__heroEye : undefined;
      const rest = trialEye?.rest ?? LID_REST;
      const down = (eyes[i].rotation.x * 180) / Math.PI;
      // Up, the lid clears the iris with the eye. Down, it follows only part of
      // the way, or the eye would look half asleep.
      const open = Math.max(LID_OPEN, rest + (down < 0 ? down : down * LID_FOLLOW_DOWN));
      const angle = lerp(open, LID_SHUT, Math.max(shut, extra ? extra.lids * extraHold : 0));
      lid.rotation.x = (angle * Math.PI) / 180;
      const material = shadow.material as MeshBasicMaterial;
      material.opacity = LID_SHADOW.darkness * smoothstep(0, LID_SHADOW.from, angle - LID_OPEN);
      shadow.visible = material.opacity > 0;
    });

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
    pointerMoved = true;
    requestFrame();
  }

  function onPointerLeave(event: PointerEvent) {
    // A lifted or scrolling finger also "leaves"; touches let go on their own.
    if (event.pointerType === "touch") return;
    pointer = null;
    requestFrame();
  }

  // Touch screens have no hover, so the figure looks at the finger instead,
  // and back at the visitor a moment after it lifts. Touch events, not
  // pointer ones: those are cancelled as soon as the page starts to scroll.
  let touchRelease = 0;
  function onTouch(event: TouchEvent) {
    const touch = event.touches[0];
    if (!touch) return;
    window.clearTimeout(touchRelease);
    pointer = { x: touch.clientX, y: touch.clientY };
    pointerMoved = true;
    requestFrame();
  }

  // Turning the phone about the screen's upright axis, its right edge going
  // away, puts the visitor to the right of the figure; its top coming nearer
  // puts them above. beta turns about the phone's long-side axis, gamma about
  // its short one, so which is which depends on how the screen is turned.
  function onOrientation(event: DeviceOrientationEvent) {
    if (event.beta === null || event.gamma === null) return;
    const { beta, gamma } = event;
    const angle = (((screen.orientation?.angle ?? 0) % 360) + 360) % 360;
    const [x, y] =
      angle === 90 ? [beta, -gamma] : angle === 180 ? [-gamma, -beta] : angle === 270 ? [-beta, gamma] : [gamma, beta];
    const jumped = Math.abs(wrapDegrees(x - tiltNow.x)) > TILT.jump || Math.abs(wrapDegrees(y - tiltNow.y)) > TILT.jump;
    if (!tiltSeen || jumped) {
      tiltRest.x = x;
      tiltRest.y = y;
    } else {
      // Keep the resting angle on the same side of a wrap as the reading.
      tiltRest.x = x - wrapDegrees(x - tiltRest.x);
      tiltRest.y = y - wrapDegrees(y - tiltRest.y);
    }
    tiltNow.x = x;
    tiltNow.y = y;
    tiltSeen = true;
    requestFrame();
  }

  function onTouchEnd(event: TouchEvent) {
    if (event.touches.length) return;
    window.clearTimeout(touchRelease);
    touchRelease = window.setTimeout(() => {
      pointer = null;
      requestFrame();
    }, TOUCH_HOLD * 1000);
  }

  const resizeObserver = new ResizeObserver(resize);
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) requestFrame();
  });

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onPointerLeave);
  window.addEventListener("touchstart", onTouch, { passive: true });
  window.addEventListener("touchmove", onTouch, { passive: true });
  window.addEventListener("touchend", onTouchEnd, { passive: true });
  window.addEventListener("touchcancel", onTouchEnd, { passive: true });
  // Android phones report tilt freely. iOS reports it only after a permission
  // prompt, which the page does not raise, so there the listener hears nothing.
  // (Chrome also has requestPermission, so its presence does not mean iOS.)
  if (!reducedMotion && touchScreen.matches && "DeviceOrientationEvent" in window) {
    window.addEventListener("deviceorientation", onOrientation);
  }
  window.addEventListener("scroll", readScroll, { passive: true });
  resizeObserver.observe(stage);
  if (desk) resizeObserver.observe(desk);
  visibilityObserver.observe(stage);

  // ---- model -------------------------------------------------------------
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  loader
    .loadAsync(modelUrl, (event) => opts.onProgress(event.loaded))
    .then(async (gltf) => {
      const wear = await dressing;
      if (disposed) return;
      const model = gltf.scene;
      model.traverse((child) => {
        const mesh = child as Mesh;
        if (mesh.isMesh) {
          const material = mesh.material as MeshStandardMaterial;
          // Lenses and the painted lid shadow are see-through. The frame casts
          // the thin shadow sunlit glasses draw on a face.
          mesh.castShadow = !material.transparent;
          mesh.receiveShadow = !material.transparent;
          // Bounds are measured in the resting pose; the figure is always in view.
          mesh.frustumCulled = false;
          if (material.name === "face" || material.name === "skin" || material.name === "hands") {
            // The source art runs warm; the page light is warm already.
            material.color.setRGB(0.9, 0.96, 1);
            softenSkin(material);
          }
          // The job title can land on the cord ends; keep it readable there.
          if (material.name === "tips") material.color.setScalar(0.75);
          if (["hoodie", "tips", "skin", "face"].includes(material.name)) addBreathing(mesh, breath, deepAir);
          if (material.name === "eye" && material.map) {
            const trialIris = import.meta.env.DEV ? (window as unknown as { __heroEye?: { iris?: number; white?: number } }).__heroEye : undefined;
            material.map.center.set(0.5, 0.5);
            material.map.repeat.setScalar(1 / (trialIris?.iris ?? IRIS_SCALE));
            if (trialIris?.white) material.color.setScalar(trialIris.white);
          }
          for (const map of [material.map, material.normalMap]) {
            if (map) map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
          }
        }
        if (child.name === "eyeRPivot" || child.name === "eyeLPivot") eyes.push(child);
        if (child.name === "headJoint") head = child;
        if (/^(spine|chest|(shoulder|arm|forearm|hand|fingers|fingerTips|thumb)[LR])$/.test(child.name)) rig[child.name] = child;
      });
      chestRest = rig.chest?.position.y ?? 0;
      const face = findFace(model);
      if (face) {
        if ((face as SkinnedMesh).isSkinnedMesh) {
          darkenNostrils(face as SkinnedMesh);
          raiseBrows(face as SkinnedMesh, browLift);
          model.traverse((child) => {
            const part = child as SkinnedMesh;
            if (part.isSkinnedMesh && ["face", "skin"].includes((part.material as MeshStandardMaterial).name)) reshapeFace(part);
          });
        }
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
      const wearHead = head as Object3D | null;
      if (wear && wearHead) {
        try {
          wear({
            head: wearHead,
            chest: rig.chest ?? null,
            model,
            anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
            breathe: (mesh) => addBreathing(mesh, breath, deepAir, true),
          });
        } catch (error) {
          if (import.meta.env.DEV) console.info("[hero] holiday accessory unavailable:", error);
        }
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
    window.removeEventListener("touchstart", onTouch);
    window.removeEventListener("touchmove", onTouch);
    window.removeEventListener("touchend", onTouchEnd);
    window.removeEventListener("touchcancel", onTouchEnd);
    window.clearTimeout(touchRelease);
    window.removeEventListener("deviceorientation", onOrientation);
    window.removeEventListener("scroll", readScroll);
    resizeObserver.disconnect();
    visibilityObserver.disconnect();
    renderer.dispose();
  }

  return { dispose };
}
