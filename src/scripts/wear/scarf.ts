import { Color, Group, Mesh, MeshPhysicalMaterial, SRGBColorSpace, Vector3 } from "three";
import { clamp01, curve, grid, prepare, smooth, texture, type Wearer } from "./shared";

/**
 * Lunar New Year: a red knit scarf wrapped once round the neck, resting on
 * the hood's rim, knotted at the front on the figure's left (the visitor's
 * right), with one end hanging down the chest to a short fringe. Built in the
 * chest joint's space, so it rises with the chest, and it swells with the
 * hoodie under it as the figure breathes.
 *
 * Measured on the current model, in the chest joint's space, as distances
 * from the neck's middle (0, y, 0.02): the hood hugs the neck up to y 0.46
 * at the sides (both about 0.13 out), then opens to 0.21 by y 0.49, so the
 * roll rests there, above it. At the front the hood dips to y 0.385, and the
 * chin's lowest point is at y 0.496, 0.217 in front, so the roll stays under
 * 0.445 there.
 */

// The loop's middle line: distance out at the sides, the front and the back
// (from z 0.02), and its height at the front, sides and back.
const LOOP = { side: 0.153, front: 0.13, back: 0.14, centre: 0.02, low: 0.415, middle: 0.5, high: 0.525 };
// The roll's half-thickness out from the neck, and half-height: fuller at the
// front, where it bunches below the chin.
const ROLL = { radial: 0.023, tall: 0.022, frontTall: 0.03 };
// Where round the loop the knot sits, in degrees from the figure's left side
// towards the front.
const KNOT_AT = 62;
const KNOT_SIZE = 0.03;
// The hanging end's middle line, from the knot down the chest, kept a little
// off the hoodie.
const TAIL = curve([
  new Vector3(0.074, 0.414, 0.164),
  new Vector3(0.088, 0.37, 0.162),
  new Vector3(0.097, 0.31, 0.172),
  new Vector3(0.104, 0.25, 0.208),
  new Vector3(0.11, 0.205, 0.238),
]);
const TAIL_SIZE = { width: 0.068, thick: 0.012 };
const FRINGE = { strands: 9, length: 0.03, radius: 0.0032 };

const WOOL = "#b8182a";

/**
 * Knit stitches painted as light and shade: columns of V's. Painted, not a
 * bump map, because fine bumps shimmer into stripes on screen.
 */
const knitTexture = () =>
  texture(128, (g, random) => {
    g.fillStyle = "#9a9a9a";
    g.fillRect(0, 0, 128, 128);
    g.lineCap = "round";
    const columns = 8;
    const rows = 10;
    for (let c = 0; c < columns; c++) {
      for (let r = 0; r <= rows; r++) {
        const x = (c + 0.5) * (128 / columns);
        const y = r * (128 / rows);
        const shade = 225 + Math.round(random() * 30);
        g.strokeStyle = `rgb(${shade}, ${shade}, ${shade})`;
        g.lineWidth = 4.5;
        for (const side of [-1, 1]) {
          g.beginPath();
          g.moveTo(x + side * 6, y + 1);
          g.lineTo(x + side * 1, y + 10);
          g.stroke();
        }
      }
    }
  });

/** The loop's middle line, `a` round from the figure's left side towards the front. */
function loopAt(a: number, out: Vector3) {
  const front = Math.sin(a);
  const reach = front > 0 ? LOOP.front : LOOP.back;
  const height = front > 0 ? LOOP.middle + (LOOP.low - LOOP.middle) * front : LOOP.middle + (LOOP.high - LOOP.middle) * -front;
  return out.set(Math.cos(a) * LOOP.side, height, LOOP.centre + front * reach);
}

/**
 * A tube along a path, its cross-section a rounded rectangle `width` across
 * (towards `across`) by `thick`; `size` scales it along the way.
 */
function strip(along: (f: number, out: Vector3) => Vector3, across: Vector3, width: number, thick: number, size: (f: number) => number, rows = 40, around = 40) {
  const here = new Vector3();
  const ahead = new Vector3();
  const tangent = new Vector3();
  const side = new Vector3();
  const normal = new Vector3();
  return grid(rows, around, (r, c) => {
    const f = r / rows;
    const v = (c / around) * Math.PI * 2;
    along(f, here);
    if (f < 1) along(f + 0.01, ahead).sub(here);
    else ahead.copy(here).sub(along(0.99, tangent));
    tangent.copy(ahead).normalize();
    side.copy(across).addScaledVector(tangent, -across.dot(tangent)).normalize();
    normal.crossVectors(side, tangent).normalize();
    // A squarish ellipse: flat faces, round edges.
    const cos = Math.cos(v);
    const sin = Math.sin(v);
    const s = size(f);
    const at = here
      .clone()
      .addScaledVector(side, Math.sign(cos) * Math.abs(cos) ** 0.5 * (width / 2) * s)
      .addScaledVector(normal, Math.sign(sin) * Math.abs(sin) ** 0.5 * (thick / 2) * s);
    return { at, uv: [c / around, f * 1.6], shade: 0.85 + 0.15 * Math.max(0, sin) };
  });
}

export function wear(wearer: Wearer) {
  if (!wearer.chest) return;
  const knit = knitTexture();
  knit.anisotropy = wearer.anisotropy;
  knit.colorSpace = SRGBColorSpace;
  const wool = new MeshPhysicalMaterial({
    name: "scarfWool",
    color: new Color(WOOL),
    map: knit,
    roughness: 0.92,
    sheen: 0.45,
    sheenRoughness: 0.6,
    sheenColor: new Color("#e06a6a"),
    vertexColors: true,
  });

  // The loop: a soft roll, bunching a little, its outward direction across
  // the middle line.
  const around = 180;
  const section = 28;
  const here = new Vector3();
  const ahead = new Vector3();
  const up = new Vector3(0, 1, 0);
  const loop = grid(around, section, (r, c) => {
    const a = (r / around) * Math.PI * 2;
    const v = (c / section) * Math.PI * 2;
    loopAt(a, here);
    const outward = loopAt(a + 0.01, ahead).sub(here).cross(up).normalize();
    const front = Math.max(0, Math.sin(a));
    const tall = ROLL.tall + (ROLL.frontTall - ROLL.tall) * front;
    const bunch = 1 + 0.1 * Math.sin(a * 7 + 1) * Math.sin(a * 3);
    const at = here
      .clone()
      .addScaledVector(outward, Math.cos(v) * ROLL.radial * bunch)
      .addScaledVector(up, Math.sin(v) * tall * bunch);
    return { at, uv: [(c / section) * 1.2, (r / around) * 16], shade: 0.82 + 0.18 * (0.5 + 0.5 * Math.sin(v)) };
  });

  // The knot: a squashed ball of wool on the loop, where the end comes out.
  const knotAt = loopAt((KNOT_AT * Math.PI) / 180, new Vector3()).add(new Vector3(0, -0.004, 0.012));
  const knot = grid(20, 32, (r, c) => {
    const v = (r / 20) * Math.PI;
    const u = (c / 32) * Math.PI * 2;
    const lump = 1 + 0.12 * Math.sin(u * 3 + v * 2);
    const at = new Vector3(Math.sin(v) * Math.cos(u), Math.cos(v) * 0.85, Math.sin(v) * Math.sin(u) * 0.7).multiplyScalar(KNOT_SIZE * lump);
    return { at: at.add(knotAt), uv: [c / 16, r / 10], shade: 0.8 + 0.2 * (0.5 + 0.5 * Math.cos(v)) };
  });

  // The end: a flat strip down the chest, narrower where the knot pinches it.
  const tail = strip(TAIL, new Vector3(1, 0, 0.25), TAIL_SIZE.width, TAIL_SIZE.thick, (f) => 0.7 + 0.3 * smooth(clamp01(f / 0.25)));

  // The fringe: short strands hanging from the end.
  const fringe: Mesh[] = [];
  const end = TAIL(1, new Vector3());
  for (let i = 0; i < FRINGE.strands; i++) {
    const across = (i / (FRINGE.strands - 1) - 0.5) * TAIL_SIZE.width * 0.86;
    const sway = Math.sin(i * 2.3) * 0.004;
    const start = end.clone().add(new Vector3(across * 0.97, 0.002, across * 0.24));
    const strand = curve([
      start,
      start.clone().add(new Vector3(sway, -FRINGE.length * 0.5, 0.004)),
      start.clone().add(new Vector3(sway * 1.6, -FRINGE.length * (0.9 + 0.2 * Math.sin(i * 5.1)), 0.006)),
    ]);
    fringe.push(new Mesh(strip(strand, new Vector3(1, 0, 0), FRINGE.radius * 2, FRINGE.radius * 2, (f) => 1 - 0.3 * f, 8, 8), wool));
  }

  const scarf = new Group();
  scarf.name = "scarf";
  const meshes = prepare(new Mesh(loop, wool), new Mesh(knot, wool), new Mesh(tail, wool), ...fringe);
  scarf.add(...meshes);
  wearer.chest.add(scarf);
  scarf.updateWorldMatrix(true, true);
  // One material for all of it, so breathing is added once.
  wearer.breathe(meshes[0]);
}
