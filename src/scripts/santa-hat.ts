import {
  BufferGeometry,
  CanvasTexture,
  Color,
  Euler,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  RepeatWrapping,
  Vector3,
  type MeshStandardMaterial,
  type Object3D,
  type SkinnedMesh,
} from "three";

/**
 * A small Santa hat worn on one side of the Hero figure's head, in December
 * only (see season.ts).
 *
 * Built in the head joint's own space, so it turns, nods and dozes with the
 * head. Measured on the current model, where the hair is 0.45 wide and its
 * top sits 0.51 above the joint: on a wide screen that top is only a few
 * pixels under the window's edge, so the hat sits low on the figure's left
 * (the visitor's right), leaning out with the curve of the hair, and its
 * point flops down beside the head instead of standing up. Hair inside the
 * brim is hidden, as if pressed down under the hat.
 */

// Where the middle of the brim sits on the hair, and how the hat leans
// there (radians): out to the side with the head's curve, a little back.
const SEAT = { at: new Vector3(0.138, 0.418, 0.02), lean: -0.7, back: -0.12 };
// The brim's fur roll: half-width, half-depth and thickness.
const BRIM = { width: 0.104, depth: 0.098, thick: 0.021 };
// The point's path from the middle of the brim, in the hat's own space (up is
// out of the head): up a little, then over and down past the side of the
// head. The bend stays wider than the cloth, so the fold never crosses itself.
const SPINE = [
  new Vector3(0, 0, 0),
  new Vector3(0.003, 0.04, -0.004),
  new Vector3(0.026, 0.075, -0.012),
  new Vector3(0.072, 0.088, -0.022),
  new Vector3(0.118, 0.058, -0.03),
  new Vector3(0.14, 0.004, -0.034),
];
// The cloth's width along the path, as a share of the brim.
const TAPER: [number, number][] = [
  [0, 1],
  [0.15, 0.92],
  [0.35, 0.64],
  [0.6, 0.32],
  [0.82, 0.15],
  [1, 0.08],
];
const POMPOM = 0.034;
// Hair inside the brim is hidden above this height over the brim's middle,
// inside the fur roll, so the cut never shows.
const HAIR_CUT = 0.004;

// Fur fibres: layers of see-through shells over the fur's surface, each with
// fewer fibres than the one below, out to this length; inner layers darker.
const FIBRES = { layers: 10, pompom: 0.007, brim: 0.005, inner: 0.62 };

const VELVET = "#8c1124";
const FUR = "#f3efe6";

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function taperAt(f: number) {
  const next = TAPER.findIndex(([at]) => at >= f);
  if (next <= 0) return TAPER[0][1];
  const [[a, sa], [b, sb]] = [TAPER[next - 1], TAPER[next]];
  const t = (f - a) / (b - a);
  return lerp(sa, sb, t * t * (3 - 2 * t));
}

/** A point on a smooth curve through SPINE, f from 0 to 1 (Catmull-Rom). */
function spineAt(f: number, out: Vector3) {
  const n = SPINE.length - 1;
  const i = Math.min(n - 1, Math.floor(f * n));
  const t = f * n - i;
  const p0 = SPINE[Math.max(0, i - 1)];
  const [p1, p2] = [SPINE[i], SPINE[i + 1]];
  const p3 = SPINE[Math.min(n, i + 2)];
  const t2 = t * t;
  const t3 = t2 * t;
  for (const axis of ["x", "y", "z"] as const) {
    out[axis] =
      0.5 *
      (2 * p1[axis] +
        (-p0[axis] + p2[axis]) * t +
        (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t2 +
        (-p0[axis] + 3 * p1[axis] - 3 * p2[axis] + p3[axis]) * t3);
  }
  return out;
}

/** Fine fibres for the fur's bump map: short soft strokes in every direction. */
function furTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#808080";
  g.fillRect(0, 0, 256, 256);
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.lineCap = "round";
  for (let i = 0; i < 2600; i++) {
    const x = random() * 256;
    const y = random() * 256;
    const angle = random() * Math.PI * 2;
    const length = 3 + random() * 7;
    const shade = Math.round(random() * 255);
    g.strokeStyle = `rgba(${shade}, ${shade}, ${shade}, 0.5)`;
    g.lineWidth = 0.6 + random();
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    g.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

/**
 * Fur grows in tufts: directions spread evenly over a sphere (a Fibonacci
 * spiral, nudged so the pattern is not regular), each a soft round lump.
 * Returns how far a direction is up a tuft, 0 in the gaps to 1 on top.
 */
function tufts(count: number, size: number, seed: number) {
  let s = seed;
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const centres: { at: Vector3; edge: number }[] = [];
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count;
    const r = Math.sqrt(1 - y * y);
    const a = i * Math.PI * (3 - Math.sqrt(5));
    const at = new Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
      .addScaledVector(new Vector3(random() - 0.5, random() - 0.5, random() - 0.5), size * 1.2)
      .normalize();
    // Tufts of uneven size, so the surface is not a regular dimpled pattern.
    centres.push({ at, edge: Math.cos(size * (0.6 + random() * 0.9)) });
  }
  return (direction: Vector3) => {
    let top = 0;
    for (const { at, edge } of centres) top = Math.max(top, clamp01((direction.dot(at) - edge) / (1 - edge)));
    return Math.sqrt(top);
  };
}

/** Fibre ends seen from above: dense dots of random length, for the shells. */
function fibreTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, 256, 256);
  let seed = 23;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9000; i++) {
    const shade = Math.round(255 * random() ** 0.7);
    g.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
    g.fillRect(Math.floor(random() * 256), Math.floor(random() * 256), 1 + Math.round(random()), 1 + Math.round(random()));
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

/**
 * Shell fur: copies of a surface pushed out along its normals, each keeping
 * only the fibres long enough to reach it, so the edge reads as soft fluff
 * and the fur has depth under the light.
 */
function fibreShells(base: BufferGeometry, length: number, color: Color, fibres: CanvasTexture) {
  const normal = base.attributes.normal;
  const position = base.attributes.position;
  const shells: Mesh[] = [];
  for (let i = 1; i <= FIBRES.layers; i++) {
    const t = i / FIBRES.layers;
    const geometry = base.clone();
    const moved = geometry.attributes.position;
    for (let k = 0; k < moved.count; k++) {
      moved.setXYZ(
        k,
        position.getX(k) + normal.getX(k) * length * t,
        position.getY(k) + normal.getY(k) * length * t,
        position.getZ(k) + normal.getZ(k) * length * t,
      );
    }
    const material = new MeshPhysicalMaterial({
      color: color.clone().multiplyScalar(lerp(FIBRES.inner, 1, t)),
      roughness: 1,
      vertexColors: true,
      alphaMap: fibres,
      alphaTest: lerp(0.15, 0.85, t),
      sheen: 0.5,
      sheenRoughness: 0.8,
      sheenColor: new Color("#ffffff"),
    });
    const shell = new Mesh(geometry, material);
    shell.frustumCulled = false;
    shells.push(shell);
  }
  return shells;
}

type Point = { at: Vector3; uv: [number, number]; shade?: number };

function grid(rows: number, columns: number, point: (r: number, c: number) => Point) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= columns; c++) {
      const { at, uv, shade = 1 } = point(r, c);
      positions.push(at.x, at.y, at.z);
      uvs.push(...uv);
      colors.push(shade, shade, shade);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const a = r * (columns + 1) + c;
      const b = a + columns + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Adds the hat to the head and hides the hair under it. */
export function addSantaHat(head: Object3D, model: Object3D, anisotropy: number) {
  // The hat's own space inside the head: up is out of the hair.
  const seat = new Matrix4().makeRotationFromEuler(new Euler(SEAT.back, 0, SEAT.lean)).setPosition(SEAT.at);

  // Fur: bright on the tufts, darker in the gaps between them and underneath,
  // which is what makes a fluffy shape read as round.
  const fur = new MeshPhysicalMaterial({
    name: "hatFur",
    color: new Color(FUR),
    roughness: 1,
    vertexColors: true,
    bumpMap: furTexture(),
    bumpScale: 0.8,
    sheen: 0.4,
    sheenRoughness: 0.8,
    sheenColor: new Color("#ffffff"),
  });
  fur.bumpMap!.anisotropy = anisotropy;
  const velvet = new MeshPhysicalMaterial({
    name: "hatVelvet",
    color: new Color(VELVET),
    roughness: 0.78,
    sheen: 1,
    sheenRoughness: 0.4,
    sheenColor: new Color("#ff8f8f"),
  });

  // The brim: a roll of fur tufts around the hat's opening.
  const around = 120;
  const across = 20;
  const brimTufts = tufts(220, 0.3, 5);
  const outward = new Vector3();
  const tube = new Vector3();
  const brim = grid(across, around, (r, c) => {
    const u = (c / around) * Math.PI * 2;
    const v = (r / across) * Math.PI * 2;
    outward.set(Math.cos(u) * BRIM.depth, 0, Math.sin(u) * BRIM.width).normalize();
    // Tufts are looked up on a sphere wrapped round the roll.
    tube.set(Math.cos(u) * Math.cos(v), Math.sin(v), Math.sin(u) * Math.cos(v));
    const tuft = brimTufts(tube);
    const thick = BRIM.thick * (0.86 + 0.22 * tuft);
    const at = new Vector3(Math.cos(u) * BRIM.width, 0, Math.sin(u) * BRIM.depth)
      .addScaledVector(outward, Math.cos(v) * thick)
      .add(new Vector3(0, Math.sin(v) * thick * 0.95, 0));
    return { at, uv: [c / 60, r / 20], shade: (0.78 + 0.22 * tuft) * (0.8 + 0.2 * (Math.sin(v) * 0.5 + 0.5)) };
  });

  // The cloth: rings along the spine, each across the path, as wide as the
  // brim at the bottom and narrowing to the point, with soft folds.
  const lengthwise = 48;
  const tangent = new Vector3();
  const side = new Vector3();
  const front = new Vector3();
  const here = new Vector3();
  const ahead = new Vector3();
  const cloth = grid(lengthwise, around, (r, c) => {
    const f = r / lengthwise;
    const u = (c / around) * Math.PI * 2;
    spineAt(f, here);
    if (f < 1) spineAt(f + 0.01, ahead).sub(here);
    else ahead.copy(here).sub(spineAt(0.99, tangent));
    tangent.copy(ahead).normalize();
    if (f === 0) tangent.set(0, 1, 0);
    front.set(0, 0, 1);
    side.crossVectors(tangent, front).normalize().negate();
    front.crossVectors(side, tangent).normalize();
    const width = taperAt(f);
    const fold = 1 + 0.04 * Math.sin(u * 4 + f * 8) * Math.min(1, f * 4) * (1 - f);
    const at = here
      .clone()
      .addScaledVector(side, Math.cos(u) * BRIM.width * 0.95 * width * fold)
      .addScaledVector(front, Math.sin(u) * BRIM.depth * 0.95 * width * fold)
      .add(new Vector3(0, f === 0 ? BRIM.thick * 0.4 : 0, 0));
    if (r === lengthwise) at.copy(spineAt(1, here));
    return { at, uv: [c / around, f] };
  });

  // The pompom: a ball of tufts, shaded in its gaps and underneath.
  const ballTufts = tufts(200, 0.3, 9);
  const direction = new Vector3();
  const ball = grid(40, 80, (r, c) => {
    const v = (r / 40) * Math.PI;
    const u = (c / 80) * Math.PI * 2;
    direction.set(Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u));
    const tuft = ballTufts(direction);
    const at = direction.clone().multiplyScalar(POMPOM * (0.82 + 0.24 * tuft));
    return { at, uv: [c / 80, r / 40], shade: (0.76 + 0.24 * tuft) * (0.66 + 0.34 * (direction.y * 0.5 + 0.5)) };
  });

  const hat = new Group();
  hat.name = "santaHat";
  hat.matrixAutoUpdate = false;
  hat.matrix.copy(seat);
  const pompom = new Mesh(ball, fur);
  pompom.position.copy(spineAt(1, here)).add(new Vector3(0.006, -POMPOM * 0.45, 0));
  for (const mesh of [new Mesh(brim, fur), new Mesh(cloth, velvet), pompom]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    hat.add(mesh);
  }
  const fibres = fibreTexture();
  fibres.anisotropy = anisotropy;
  hat.add(...fibreShells(brim, FIBRES.brim, fur.color, fibres));
  pompom.add(...fibreShells(ball, FIBRES.pompom, fur.color, fibres));
  head.add(hat);

  // Hide the hair inside the brim, tested in the hat's space.
  const fromHead = { value: seat.clone().invert() };
  const opening = { value: new Vector3(BRIM.width, BRIM.depth, HAIR_CUT) };
  model.traverse((child) => {
    const mesh = child as SkinnedMesh;
    if (!mesh.isSkinnedMesh || (mesh.material as MeshStandardMaterial).name !== "hair") return;
    const joint = mesh.skeleton.bones.indexOf(head as never);
    if (joint < 0) return;
    // Skinning in reverse for the head joint: bound position to head space.
    const toHead = { value: new Matrix4().multiplyMatrices(mesh.skeleton.boneInverses[joint], mesh.bindMatrix) };
    const material = mesh.material as MeshStandardMaterial;
    const before = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => `${key}-hat`;
    material.onBeforeCompile = (shader, gl) => {
      before.call(material, shader, gl);
      shader.uniforms.hatSpace = toHead;
      shader.uniforms.hatFromHead = fromHead;
      shader.uniforms.hatOpening = opening;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform mat4 hatSpace;\nuniform mat4 hatFromHead;\nvarying vec3 vHatAt;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvHatAt = (hatFromHead * hatSpace * vec4(position, 1.0)).xyz;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 hatOpening;\nvarying vec3 vHatAt;")
        .replace(
          "#include <clipping_planes_fragment>",
          `#include <clipping_planes_fragment>
          if (vHatAt.y > hatOpening.z && length(vHatAt.xz / hatOpening.xy) < 1.0) discard;`,
        );
    };
  });
}
