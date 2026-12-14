import { BoxGeometry, Color, DoubleSide, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Vector3 } from "three";
import { type Brim, curve, grid, hideHair, prepare, profile, seat, sweep, texture, type Wearer } from "./shared";

/**
 * Halloween: a small witch hat worn on one side of the head. A wide felt
 * brim whose edge droops and waves, a pointed crown whose tip bends over
 * (so the hat stays under the window's top edge), an orange band and a
 * small gold buckle. Built in the head joint's space, so it moves with the
 * head.
 */

const SEAT = { at: new Vector3(0.138, 0.424, 0.018), lean: -0.68, back: -0.1 };
// The crown's opening on the hair: half-width and half-depth.
const CROWN = { width: 0.088, depth: 0.084 };
// The brim, from the crown out: how far it reaches past the crown, its
// thickness, how far its edge droops and how much it waves (all in figure
// heights), and how many waves go round.
const BRIM: Brim = { reach: 0.068, thick: 0.0045, droop: 0.018, wave: 0.008, waves: 5, phase: 0.6 };
// The crown's path in the hat's own space: straight up, then the tip bends
// over to the side and a little back.
const SPINE = curve([
  new Vector3(0, 0, 0),
  new Vector3(0.002, 0.05, -0.003),
  new Vector3(0.012, 0.1, -0.008),
  new Vector3(0.038, 0.13, -0.016),
  new Vector3(0.078, 0.138, -0.024),
  new Vector3(0.108, 0.116, -0.03),
]);
const TAPER = profile([
  [0, 1],
  [0.2, 0.78],
  [0.5, 0.46],
  [0.78, 0.2],
  [1, 0.04],
]);
// The band round the crown's foot: from and to, in figure heights above the
// brim, and how far it stands off the felt. The crown's path climbs 0.05 per
// fifth of its length at first, so a height there is a share of 0.25.
const BAND = { from: 0.004, to: 0.026, off: 0.0025 };
// The hair is hidden under the crown, and under the brim down to just below
// its underside, so none pokes through it.
const HAIR_CUT = -0.004;
// How far the crown's foot reaches down under the brim, into the hair.
const SKIRT = 0.045;

const FELT = "#2b2233";
const RIBBON = "#e2761c";
const BUCKLE = "#d9b04a";

/** Felt: fine fuzz for the bump map. */
const feltTexture = () =>
  texture(256, (g, random) => {
    g.fillStyle = "#808080";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 16000; i++) {
      const shade = Math.round(90 + random() * 80);
      g.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.6)`;
      g.fillRect(random() * 256, random() * 256, 1, 1);
    }
  });

export function wear(wearer: Wearer) {
  const placed = seat(SEAT.at, SEAT.lean, SEAT.back);
  const felt = new MeshPhysicalMaterial({
    name: "witchFelt",
    color: new Color(FELT),
    roughness: 0.92,
    bumpMap: feltTexture(),
    bumpScale: 0.6,
    sheen: 0.8,
    sheenRoughness: 0.6,
    sheenColor: new Color("#8a6aa8"),
    vertexColors: true,
  });
  felt.bumpMap!.anisotropy = wearer.anisotropy;

  // The brim: a thin round-edged sheet from the crown outwards. Its cross
  // section is a flat ellipse swept round the crown; the edge droops and waves.
  const around = 140;
  const across = 16;
  const brim = grid(across, around, (r, c) => {
    // Clockwise seen from above, so the faces point out of the sheet.
    const u = -(c / around) * Math.PI * 2;
    const v = (r / across) * Math.PI * 2;
    // 0 at the crown, 1 at the edge.
    const out = 0.5 - 0.5 * Math.cos(v);
    const reach = BRIM.reach * (1 + 0.08 * Math.sin(u * 2 + 1));
    const radiusX = CROWN.width + reach * out;
    const radiusZ = CROWN.depth + reach * out;
    const edge = out * out;
    const y = Math.sin(v) * BRIM.thick - BRIM.droop * edge + BRIM.wave * edge * Math.sin(u * BRIM.waves + BRIM.phase);
    const at = new Vector3(Math.cos(u) * radiusX, y, Math.sin(u) * radiusZ);
    // The underside is in shade.
    return { at, uv: [c / 20, out * 2], shade: Math.sin(v) < 0 ? 0.72 : 1 };
  });

  const crown = sweep({ along: SPINE, taper: TAPER, width: CROWN.width, depth: CROWN.depth, fold: 0.03 });
  const crownColors = crown.attributes.color;
  for (let i = 0; i < crownColors.count; i++) crownColors.setXYZ(i, 1, 1, 1);

  // The band: a short straight ring just outside the crown's foot.
  const band = grid(2, around, (r, c) => {
    const u = (c / around) * Math.PI * 2;
    const y = r === 0 ? BAND.from : r === 1 ? (BAND.from + BAND.to) / 2 : BAND.to;
    const scale = TAPER(y / 0.25) + BAND.off / CROWN.width;
    return { at: new Vector3(Math.cos(u) * CROWN.width * scale, y, Math.sin(u) * CROWN.depth * scale), uv: [c / around, r / 2] };
  });
  const ribbon = new MeshPhysicalMaterial({ name: "witchRibbon", color: new Color(RIBBON), roughness: 0.55, sheen: 0.6, sheenColor: new Color("#ffc27a") });

  // The buckle sits on the band at the front.
  const buckleMaterial = new MeshStandardMaterial({ name: "witchBuckle", color: new Color(BUCKLE), metalness: 0.85, roughness: 0.35 });
  const buckle = new Group();
  const frame = 0.0035;
  const size = { w: 0.026, h: 0.024 };
  for (const [w, h, x, y] of [
    [size.w, frame, 0, size.h / 2 - frame / 2],
    [size.w, frame, 0, -size.h / 2 + frame / 2],
    [frame, size.h, size.w / 2 - frame / 2, 0],
    [frame, size.h, -size.w / 2 + frame / 2, 0],
  ]) {
    const bar = new Mesh(new BoxGeometry(w, h, 0.003), buckleMaterial);
    bar.position.set(x, y, 0);
    buckle.add(bar);
  }
  const bandMiddle = (BAND.from + BAND.to) / 2;
  const bandScale = TAPER(bandMiddle / 0.25) + BAND.off / CROWN.width;
  buckle.position.set(0, bandMiddle, CROWN.depth * bandScale + 0.0015);

  // The crown's foot carries on under the brim, down into the hair, as a
  // real crown sits on the head: where the tilted hat lifts off the hair,
  // this fills the space under the brim instead of the background showing.
  const skirt = grid(1, around, (r, c) => {
    const u = -(c / around) * Math.PI * 2;
    const y = r === 0 ? 0.002 : -SKIRT;
    const shrink = r === 0 ? 0.99 : 0.94;
    return { at: new Vector3(Math.cos(u) * CROWN.width * shrink, y, Math.sin(u) * CROWN.depth * shrink), uv: [c / 20, r], shade: r === 0 ? 0.55 : 0.4 };
  });
  const skirtFelt = felt.clone();
  skirtFelt.side = DoubleSide;

  const hat = new Group();
  hat.name = "witchHat";
  hat.matrixAutoUpdate = false;
  hat.matrix.copy(placed);
  hat.add(...prepare(new Mesh(brim, felt), new Mesh(crown, felt), new Mesh(skirt, skirtFelt), new Mesh(band, ribbon)), buckle);
  buckle.traverse((child) => {
    child.castShadow = true;
    child.frustumCulled = false;
  });
  wearer.head.add(hat);

  hideHair(wearer, placed, CROWN.width, CROWN.depth, HAIR_CUT, BRIM);
}
