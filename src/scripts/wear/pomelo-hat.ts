import { BackSide, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, SRGBColorSpace, Vector3 } from "three";
import { clamp01, grid, hideHair, prepare, seat, smooth, texture, type Wearer } from "./shared";

/**
 * Mid-Autumn: a pomelo peel worn as a hat, as children in Taiwan do, small
 * and tilted to one side. A dome of peel whose rim was cut into pointed
 * lobes, green-yellow outside with its oil glands, white pith inside and
 * along the cut, and the stem's nub on top. Built in the head joint's space,
 * so it moves with the head.
 */

const SEAT = { at: new Vector3(0.126, 0.424, 0.024), lean: -0.6, back: -0.16 };
// The peel: outer radius and thickness, in figure heights.
const PEEL = { radius: 0.092, thick: 0.017 };
// The rim, as the angle down from the top, in degrees: between the lobes, and
// how much further the lobe tips reach.
const RIM = { valley: 78, tips: 20, lobes: 6 };
// Near the rim the peel springs outwards, as cut peel does, so the white
// pith shows along the lobes: this much wider at the very edge.
const FLARE = 0.34;
const STEM = { radius: 0.0075, height: 0.01 };
const HAIR_CUT = 0.0;

const RIND = "#7f9b2b";
const RIND_YELLOW = "#c4b53a";
const PITH = "#f2ead2";

/** The rim's angle down from the top, in radians, round the hat. */
const rimAt = (u: number) => ((RIM.valley + RIM.tips * (1 - Math.abs(Math.sin((u * RIM.lobes) / 2))) ** 2.2) * Math.PI) / 180;

/** A point of the peel: `share` of the way from the top down to the rim. */
function peelAt(u: number, share: number, radius: number) {
  const down = share * rimAt(u);
  const spring = 1 + FLARE * smooth(clamp01((share - 0.72) / 0.28)) ** 1.5;
  return new Vector3(Math.sin(down) * Math.cos(u) * spring, Math.cos(down), Math.sin(down) * Math.sin(u) * spring).multiplyScalar(radius);
}

export function wear(wearer: Wearer) {
  const placed = seat(SEAT.at, SEAT.lean, SEAT.back);

  // Rind: green-yellow, yellower in patches, with oil glands as small dimples.
  const rindColour = texture(256, (g, random) => {
    g.fillStyle = RIND;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `${RIND_YELLOW}${Math.round(20 + random() * 50).toString(16)}`;
      g.beginPath();
      g.arc(random() * 256, random() * 256, 12 + random() * 30, 0, Math.PI * 2);
      g.fill();
    }
  });
  const glands = texture(256, (g, random) => {
    g.fillStyle = "#909090";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2200; i++) {
      const x = random() * 256;
      const y = random() * 256;
      const r = 1.4 + random() * 2;
      const dimple = g.createRadialGradient(x, y, 0, x, y, r);
      dimple.addColorStop(0, "#202020");
      dimple.addColorStop(1, "rgba(144, 144, 144, 0)");
      g.fillStyle = dimple;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  for (const map of [rindColour, glands]) map.anisotropy = wearer.anisotropy;
  // Painted colours, so they are read as sRGB, like a photo.
  rindColour.colorSpace = SRGBColorSpace;
  const rind = new MeshPhysicalMaterial({
    name: "pomeloRind",
    map: rindColour,
    bumpMap: glands,
    bumpScale: 1.6,
    roughness: 0.5,
    clearcoat: 0.25,
    clearcoatRoughness: 0.4,
    vertexColors: true,
  });
  const pithSoft = { name: "pomeloPith", color: new Color(PITH), roughness: 0.95, vertexColors: true };
  const pithInside = new MeshStandardMaterial({ ...pithSoft, side: BackSide });
  const pithCut = new MeshStandardMaterial({ ...pithSoft, side: DoubleSide });

  const rows = 40;
  const around = 144;
  // Clockwise seen from above, so the faces point out of the dome.
  const uAt = (c: number) => -(c / around) * Math.PI * 2;
  const dome = (radius: number, shade: (share: number) => number) =>
    grid(rows, around, (r, c) => ({ at: peelAt(uAt(c), r / rows, radius), uv: [(c / around) * 4, (r / rows) * 2], shade: shade(r / rows) }));
  // The rind darkens a little towards the rim, where it curves under.
  const outside = dome(PEEL.radius, (share) => 1 - 0.15 * smooth(clamp01((share - 0.6) / 0.4)));
  const inside = dome(PEEL.radius - PEEL.thick, () => 0.82);
  // The cut edge: a strip from the rind's rim to the pith's.
  const cut = grid(1, around, (r, c) => ({ at: peelAt(uAt(c), 1, r === 0 ? PEEL.radius : PEEL.radius - PEEL.thick), uv: [c / around, r] }));

  const stem = new Mesh(new CylinderGeometry(STEM.radius * 0.8, STEM.radius, STEM.height, 16), new MeshStandardMaterial({ name: "pomeloStem", color: new Color("#6d6a33"), roughness: 0.8 }));
  stem.position.y = PEEL.radius + STEM.height / 2 - 0.002;

  // The dome's rim sits on the hair.
  const hat = new Group();
  hat.name = "pomeloHat";
  hat.matrixAutoUpdate = false;
  hat.matrix.copy(placed);
  const peel = new Group();
  peel.position.y = 0.002;
  peel.add(...prepare(new Mesh(outside, rind), new Mesh(inside, pithInside), new Mesh(cut, pithCut), stem));
  hat.add(peel);
  wearer.head.add(hat);

  // The hair goes under the lobes too, as far as they spring out.
  const opening = PEEL.radius * (1 + FLARE * 0.6);
  hideHair(wearer, placed, opening, opening, HAIR_CUT);
}
