import { Color, Group, Mesh, MeshPhysicalMaterial, Vector3 } from "three";
import { curve, fibreShells, fibreTexture, furTexture, grid, hideHair, prepare, profile, seat, sweep, tufts, type Wearer } from "./shared";

/**
 * Christmas: a small Santa hat worn on one side of the head, its point
 * flopping down beside it, with a fur brim and pompom. Built in the head
 * joint's space, so it turns, nods and dozes with the head.
 */

// Where the middle of the brim sits on the hair, and how the hat leans
// there (radians): out to the side with the head's curve, a little back.
const SEAT = { at: new Vector3(0.138, 0.418, 0.02), lean: -0.7, back: -0.12 };
// The brim's fur roll: half-width, half-depth and thickness.
const BRIM = { width: 0.104, depth: 0.098, thick: 0.021 };
// The point's path from the middle of the brim, in the hat's own space (up is
// out of the head): up a little, then over and down past the side of the
// head. The bend stays wider than the cloth, so the fold never crosses itself.
const SPINE = curve([
  new Vector3(0, 0, 0),
  new Vector3(0.003, 0.04, -0.004),
  new Vector3(0.026, 0.075, -0.012),
  new Vector3(0.072, 0.088, -0.022),
  new Vector3(0.118, 0.058, -0.03),
  new Vector3(0.14, 0.004, -0.034),
]);
// The cloth's width along the path, as a share of the brim.
const TAPER = profile([
  [0, 1],
  [0.15, 0.92],
  [0.35, 0.64],
  [0.6, 0.32],
  [0.82, 0.15],
  [1, 0.08],
]);
const POMPOM = 0.034;
// Hair inside the brim is hidden above this height over the brim's middle,
// inside the fur roll, so the cut never shows.
const HAIR_CUT = 0.004;
// Fibre length on the brim and the pompom.
const FIBRE = { brim: 0.005, pompom: 0.007 };

const VELVET = "#8c1124";
const FUR = "#f3efe6";

export function wear(wearer: Wearer) {
  const placed = seat(SEAT.at, SEAT.lean, SEAT.back);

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
  fur.bumpMap!.anisotropy = wearer.anisotropy;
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

  // The cloth starts just inside the fur roll.
  const cloth = sweep({
    along: (f, out) => SPINE(f, out).add(new Vector3(0, f === 0 ? BRIM.thick * 0.4 : 0, 0)),
    taper: TAPER,
    width: BRIM.width * 0.95,
    depth: BRIM.depth * 0.95,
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
  hat.matrix.copy(placed);
  const pompom = new Mesh(ball, fur);
  pompom.position.copy(SPINE(1, new Vector3())).add(new Vector3(0.006, -POMPOM * 0.45, 0));
  hat.add(...prepare(new Mesh(brim, fur), new Mesh(cloth, velvet), pompom));
  const fibres = fibreTexture();
  fibres.anisotropy = wearer.anisotropy;
  hat.add(...fibreShells(brim, FIBRE.brim, fur.color, fibres));
  pompom.add(...fibreShells(ball, FIBRE.pompom, fur.color, fibres));
  wearer.head.add(hat);

  hideHair(wearer, placed, BRIM.width, BRIM.depth, HAIR_CUT);
}
