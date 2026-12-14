import {
  BufferGeometry,
  CanvasTexture,
  Color,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  RepeatWrapping,
  Vector2,
  Vector3,
  Vector4,
  type MeshStandardMaterial,
  type Object3D,
  type SkinnedMesh,
} from "three";

/**
 * Building blocks for the holiday accessories (see holidays.ts): surfaces
 * made from rows of points, a cloth swept along a curve, fur, and hiding the
 * hair under a hat.
 *
 * Measured on the current model, in the head joint's space: the hair is 0.45
 * wide and 0.48 deep and its top sits 0.51 above the joint. On a wide screen
 * that top is only a few pixels under the window's edge, so hats sit low on
 * the figure's left (the visitor's right), leaning out with the curve of the
 * hair.
 */

/**
 * What an accessory is put on: the head and chest joints and the model.
 * `breathe` makes a mesh worn on the chest swell with the hoodie under it
 * as the figure breathes; call it once the mesh is in place.
 */
export type Wearer = { head: Object3D; chest: Object3D | null; model: Object3D; anisotropy: number; breathe: (mesh: Mesh) => void };

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (t: number) => t * t * (3 - 2 * t);

/** A value along 0 to 1 that eases between the given stops. */
export function profile(stops: [number, number][]) {
  return (f: number) => {
    const next = stops.findIndex(([at]) => at >= f);
    if (next <= 0) return stops[next < 0 ? stops.length - 1 : 0][1];
    const [[a, sa], [b, sb]] = [stops[next - 1], stops[next]];
    return lerp(sa, sb, smooth((f - a) / (b - a)));
  };
}

/** A smooth curve through the points, f from 0 to 1 (Catmull-Rom). */
export function curve(points: Vector3[]) {
  return (f: number, out: Vector3) => {
    const n = points.length - 1;
    const i = Math.min(n - 1, Math.floor(clamp01(f) * n));
    const t = clamp01(f) * n - i;
    const p0 = points[Math.max(0, i - 1)];
    const [p1, p2] = [points[i], points[i + 1]];
    const p3 = points[Math.min(n, i + 2)];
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
  };
}

export type Point = { at: Vector3; uv: [number, number]; shade?: number };

/** A surface from rows of points; `shade` darkens a point (vertex colour). */
export function grid(rows: number, columns: number, point: (r: number, c: number) => Point) {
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

/**
 * A cloth tube swept along a curve from the origin, up the y axis at first:
 * each ring stands across the curve, `width` by `depth` at the bottom and
 * scaled by `taper` along the way. `fold` adds soft creases. The last ring
 * closes on the point.
 */
export function sweep(options: {
  along: (f: number, out: Vector3) => Vector3;
  taper: (f: number) => number;
  width: number;
  depth: number;
  rows?: number;
  around?: number;
  fold?: number;
}) {
  const { along, taper, width, depth, rows = 48, around = 120, fold = 0.04 } = options;
  const tangent = new Vector3();
  const side = new Vector3();
  const front = new Vector3();
  const here = new Vector3();
  const ahead = new Vector3();
  return grid(rows, around, (r, c) => {
    const f = r / rows;
    const u = (c / around) * Math.PI * 2;
    along(f, here);
    if (f < 1) along(f + 0.01, ahead).sub(here);
    else ahead.copy(here).sub(along(0.99, tangent));
    tangent.copy(ahead).normalize();
    if (f === 0) tangent.set(0, 1, 0);
    front.set(0, 0, 1);
    side.crossVectors(tangent, front).normalize().negate();
    front.crossVectors(side, tangent).normalize();
    const scale = taper(f) * (1 + fold * Math.sin(u * 4 + f * 8) * Math.min(1, f * 4) * (1 - f));
    const at = here
      .clone()
      .addScaledVector(side, Math.cos(u) * width * scale)
      .addScaledVector(front, Math.sin(u) * depth * scale);
    if (r === rows) at.copy(along(1, here));
    return { at, uv: [c / around, f] };
  });
}

/** Where an accessory sits on the head: a point, a lean to the side, a tip back. */
export function seat(at: Vector3, lean: number, back: number) {
  return new Matrix4().makeRotationFromEuler(new Euler(back, 0, lean)).setPosition(at);
}

/** Canvas texture that repeats, drawn once. */
export function texture(size: number, draw: (g: CanvasRenderingContext2D, random: () => number) => void, seed = 7) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  let s = seed;
  draw(canvas.getContext("2d")!, () => (s = (s * 16807) % 2147483647) / 2147483647);
  const result = new CanvasTexture(canvas);
  result.wrapS = result.wrapT = RepeatWrapping;
  return result;
}

/** Fine fibres for a fur's bump map: short soft strokes in every direction. */
export const furTexture = () =>
  texture(
    256,
    (g, random) => {
      g.fillStyle = "#808080";
      g.fillRect(0, 0, 256, 256);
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
    },
    11,
  );

/**
 * Fur grows in tufts: directions spread evenly over a sphere (a Fibonacci
 * spiral, nudged so the pattern is not regular), each a soft round lump.
 * Returns how far a direction is up a tuft, 0 in the gaps to 1 on top.
 */
export function tufts(count: number, size: number, seed: number) {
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
export const fibreTexture = () =>
  texture(
    256,
    (g, random) => {
      g.fillStyle = "#000";
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 9000; i++) {
        const shade = Math.round(255 * random() ** 0.7);
        g.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
        g.fillRect(Math.floor(random() * 256), Math.floor(random() * 256), 1 + Math.round(random()), 1 + Math.round(random()));
      }
    },
    23,
  );

// Fur fibres: layers of see-through shells over the fur's surface, each with
// fewer fibres than the one below; inner layers darker.
const FIBRES = { layers: 10, inner: 0.62 };

/**
 * Shell fur: copies of a surface pushed out along its normals, each keeping
 * only the fibres long enough to reach it, so the edge reads as soft fluff
 * and the fur has depth under the light.
 */
export function fibreShells(base: BufferGeometry, length: number, color: Color, fibres: CanvasTexture, sheen = 0.5) {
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
      sheen,
      sheenRoughness: 0.8,
      sheenColor: new Color("#ffffff"),
    });
    const shell = new Mesh(geometry, material);
    shell.frustumCulled = false;
    shells.push(shell);
  }
  return shells;
}

/** Casts and catches shadows, and is never culled (the figure is always in view). */
export function prepare(...meshes: Mesh[]) {
  for (const mesh of meshes) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
  }
  return meshes;
}

/**
 * Hides the hair inside a hat's opening: an ellipse `width` by `depth` in
 * the hat's own space (`placed`, inside the head), above `cut`, as if the
 * hair were pressed down under the hat.
 */
/**
 * A brim as a flattened tube round the crown: how far it reaches, its
 * thickness, how far its edge droops (by the share out, squared), and how
 * much it waves, how many times round, from which angle.
 */
export type Brim = { reach: number; thick: number; droop: number; wave: number; waves: number; phase: number };

export function hideHair({ head, model }: Wearer, placed: Matrix4, width: number, depth: number, cut: number, brim?: Brim) {
  const fromHead = { value: placed.clone().invert() };
  const opening = { value: new Vector3(width, depth, cut) };
  // Under a drooping brim the cut follows the brim's underside outwards, just
  // under it, so no hair pokes through and no gap shows below it.
  const under = { value: new Vector4(brim ? brim.reach / width : 0, brim?.droop ?? 0, brim?.wave ?? 0, brim?.waves ?? 0) };
  const underMore = { value: new Vector2(brim?.thick ?? 0, brim?.phase ?? 0) };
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
      shader.uniforms.hatBrim = under;
      shader.uniforms.hatBrimMore = underMore;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform mat4 hatSpace;\nuniform mat4 hatFromHead;\nvarying vec3 vHatAt;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvHatAt = (hatFromHead * hatSpace * vec4(position, 1.0)).xyz;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 hatOpening;\nuniform vec4 hatBrim;\nuniform vec2 hatBrimMore;\nvarying vec3 vHatAt;")
        .replace(
          "#include <clipping_planes_fragment>",
          `#include <clipping_planes_fragment>
          float hatR = length(vHatAt.xz / hatOpening.xy);
          float hatCut = hatOpening.z;
          if (hatBrim.x > 0.0 && hatR > 1.0) {
            float o = clamp((hatR - 1.0) / hatBrim.x, 0.0, 1.0);
            float u = atan(vHatAt.z, vHatAt.x);
            float under = -hatBrimMore.x * 2.0 * sqrt(o * (1.0 - o)) - hatBrim.y * o * o + hatBrim.z * o * o * sin(u * hatBrim.w + hatBrimMore.y);
            hatCut = min(hatCut, under - 0.0015);
          }
          if (hatR < 1.0 + hatBrim.x * 0.97 && vHatAt.y > hatCut) discard;`,
        );
    };
  });
}
