import {
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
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
