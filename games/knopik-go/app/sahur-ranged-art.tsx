import type { SahurArtProps } from "./sahur-rig-types";

type View = SahurArtProps["view"];
type ItemProps = Pick<SahurArtProps, "kind" | "view">;

const edge = "#492f24", shadow = "#643f2b", bark = "#a56840", ochre = "#b6794b", wheat = "#c38e58";
const leather = "#825734", clasp = "#d3b17e";
const taupe = "#343239", iron = "#49535a", slate = "#70808a", edgeLight = "#a8b1aa";
const deepBlue = "#354a54", blue = "#52717a", paleBlue = "#91afaf";
const red = "#9b4938", terracotta = "#c46e50";

const rear = (view: View) => view === "away" || view === "back";
const end = (view: View) => view === "front" || view === "back";
const block = (d: string, fill: string) => <path d={d} fill={fill} />;

function Holster({view}: {view: View}) {
  // Plain pistol Sahur from the old atlas: the wood and face remain bare.
  return <>
    {block("M-18-27h36v6H-18Z M-21-26h11v10h-3v2h-7v-4h-1Z", edge)}
    {block("M-17-26h34v3H-17Z M-19-24h7v7h-5v-2h-2Z", leather)}
    {block(rear(view) ? "M-16-25h4v3h-4Z" : "M-4-26h7v4h-7Z", clasp)}
  </>;
}

function SniperCape({view}: {view: View}) {
  const away = rear(view);
  // Trim goes above the eyes; the forehead, nose, white eyes and teeth stay the
  // same cutout as the wooden reference. Woven wrap and half-cape frame the face.
  return <>
    {block(
      away ? "M-20-54h10v4h20v-4h10v23h3v9h-5v5h-8v-4H3v4h-8v-4h-8v3h-7v-5h-3v-26h3Z"
        : "M-21-54h5v20h4v7h24v-6h5v-16h5v16h2v10h-5v6h-8v-4H1v4h-8v-4h-8v3h-6v-8h-3v-24h3Z",
      deepBlue,
    )}
    {block(
      away ? "M-19-51h6v4h23v-4h8v24h-5v6H8v-4H1v4h-4v-5h-8v4h-5v-6h-4v-21h1Z"
        : "M-21-50h3v19h4v7h28v-5h5v-10h3v14h-5v5h-5v-4h-14v4h-4v-4h-9v3h-4v-8h-3Z",
      blue,
    )}
    {block(away ? "M-20-51h8v4h14v3H-13v-3h-7Z" : "M-22-44h3v13h-3Zm11 19h12v3h-12Z", paleBlue)}
    {block("M-20-66h40v6H-20Z", deepBlue)}
    {block("M-19-65h38v3h-38Z", blue)}
    {block(
      away ? "M-10-66h6v6h-6Z" : view === "front" ? "M9-66h7v6H9Z" : "M13-66h7v6h-7Z",
      clasp,
    )}
  </>;
}

function ThrowerKit({view}: {view: View}) {
  const away = rear(view);
  // Large red ear protectors and three broad pouch blocks; the reference eyes
  // and grin remain exposed. Cartridges are drawn at belt height only.
  return <>
    {block(away ? "M-22-68h44v8h-6v-4h-32v4h-6Z" : "M-21-68h5v5h-5Zm37 0h5v5h-5Z", edge)}
    {block("M-24-64h9v12h-2v3h-7v-3h-3v-9h3Zm42 0h6v3h3v9h-3v3h-8v-3h-2v-9h4Z", edge)}
    {block("M-24-61h6v9h-6Zm43 0h5v9h-5Z", red)}
    {block("M-24-61h3v6h-3Zm43 0h3v6h-3Z", terracotta)}
    {block(away ? "M-19-50h5v5h4v5h5v5h5v5h5v6H-2v-6h-5v-5h-5v-5h-4v-5h-3Z"
      : "M-19-50h5v20h5v4h-6v-2h-4Z", shadow)}
    {block("M-22-27h44v7h-4v3h-9v-3H-7v3h-9v-3h-6Z", edge)}
    {block("M-19-25h38v3h-38Z", leather)}
    {block("M-22-29h9v10h-9Zm17 3h8v9h-8Zm14 0h9v9H9Z", red)}
    {block("M-22-27h9v3h-9Zm17 3h8v3h-8Zm14 0h9v3H9Z", clasp)}
    {block("M-21-24h3v3h-3Zm17 3h3v2h-3Zm14 0h3v3h-3Z", terracotta)}
  </>;
}

function WeaponArm({view}: {view: View}) {
  // All weapons join the shoulder at (15,-52). Wrist (27,-38) marks their
  // origin. The stepped hand overlaps the grip; no floating limbs or props.
  return <>
    {block("M14-53h6v4h4v5h5v5h3v8H22v-3h-4v-5h-4v-7h-2v-5h2Z", edge)}
    {block("M15-50h4v4h4v5h5v5h2v3h-7v-4h-4v-5h-4Z", bark)}
    {block(rear(view) ? "M14-49h4v4h3v5h-3v-4h-4Z" : "M15-50h3v6h4v4h-3v-3h-4Z", ochre)}
  </>;
}
function Hand() {
  return <>
    {block("M24-40h7v3h3v6h-3v3h-8v-3h-2v-6h3Z", edge)}
    {block("M25-38h5v3h2v3h-8v-4h1Z", ochre)}
    {block("M25-38h4v3h-4Z", wheat)}
  </>;
}

function Pistol({view}: {view: View}) {
  // Independent eighth-turn art: muzzle faces the viewer in front; opposite
  // profiles mirror around the character's ground anchor in the game rig.
  if (view === "front") return <>
    {block("M19-50h14v3h3v12h-3v6H22v-6h-3Z", taupe)}
    {block("M22-47h11v10H22Z", slate)}
    {block("M25-45h6v6h-6Z", taupe)}
    {block("M22-47h11v2H22Z", edgeLight)}
  </>;
  if (view === "back") return <>
    {block("M23-63h9v5h3v17h-3v11H21v-13h2Z", taupe)}
    {block("M25-60h4v18h-4Zm-1 20h8v5h-8Z", slate)}
    {block("M25-60h4v3h-4Z", edgeLight)}
  </>;

  if (view === "side") return <>
    {block("M20-52h8v3h20v3h3v8H34v5h-4v5h-9v-10h-3v-11h2Z", taupe)}
    {block("M21-47h27v6H31v5H22v-4h-1Z", iron)}
    {block("M21-48h25v3H21Z", slate)}
    {block("M25-48h7v2h-7Z", edgeLight)}
  </>;
  if (view === "away") return <>
    {block("M19-48h9v-4h7v-3h7v-3h8v10h-7v3h-8v3h-3v6h-3v8h-9v-11h-1Z", taupe)}
    {block("M21-46h9v-4h7v-3h7v-3h4v5h-6v3h-8v4h-4v7h-4v-2h-5Z", iron)}
    {block("M23-46h7v-3h7v-3h7v-3h4v2h-4v3h-7v3h-7v3h-7Z", slate)}
    {block("M37-52h5v2h-5Z", edgeLight)}
  </>;
  return <>
    {block("M19-52h9v3h8v2h8v3h4v10h-7v-2h-9v-3h-2v9h-8v-8h-3Z", taupe)}
    {block("M22-49h5v3h9v2h7v3h3v4h-4v-2h-9v-3h-5v5h-6Z", iron)}
    {block("M22-49h5v2h9v3h7v2h-7v-2h-9v-3h-5Z", slate)}
    {block("M30-46h6v2h-6Z", edgeLight)}
  </>;
}

function LongGun({view}: {view: View}) {
  if (view === "front") return <>
    {block("M19-56h5v-4h10v4h3v18h-3v8H22v-5h-3Z", taupe)}
    {block("M25-57h7v5h-7Z", paleBlue)}
    {block("M22-46h12v9H22Z", slate)}
    {block("M25-44h6v5h-6Z", taupe)}
  </>;
  if (view === "back") return <>
    {block("M23-69h9v6h3v19h-3v13H21v-14h-3v-11h5Z", taupe)}
    {block("M25-66h4v16h-4Zm-4 14h10v5H21Z", slate)}
    {block("M22-53h6v4h-6Z", paleBlue)}
    {block("M23-41h7v7h-7Z", leather)}
  </>;

  const side = view === "side", away = view === "away";
  return <>
    {block(
      side ? "M12-45h8v-3h20v2h18v-3h6v8h-6v-2H40v6h-8v6h-9v-4h-6v4h-5Z"
        : away ? "M12-43h8v-5h10v-4h11v-4h12v-3h7v-4h5v7h-5v4h-8v3H42v5H31v8h-6v4h-7v-4h-6Z"
        : "M12-51h12v2h13v3h12v4h13v7H49v-3H38v-4H31v7h-9v-6h-7v-3h-3Z",
      taupe,
    )}
    {block(
      side ? "M14-43h11v5h-6v5h-5Z"
        : away ? "M14-41h7v-4h6v7h-8v3h-5Z"
        : "M14-49h10v3h4v4h-8v-3h-6Z",
      leather,
    )}
    {block(
      side ? "M21-46h16v3h23v2H37v2H21Z"
        : away ? "M22-46h10v-4h10v-4h12v-3h8v2h-8v4H43v4H32v4H22Z"
        : "M22-49h9v3h10v3h12v3h7v2h-9v-3H39v-3H29v-2h-7Z",
      slate,
    )}
    {block(
      side ? "M21-58h12v3h5v8H22v-3h-4v-6h3Z"
        : away ? "M21-56h6v-3h11v7h-5v3H21Z"
        : "M20-59h9v3h8v8h-8v-2h-9Z",
      taupe,
    )}
    {block(
      side ? "M22-55h9v3h4v2H22Z"
        : away ? "M23-54h5v-2h7v3h-7v2h-5Z"
        : "M22-56h6v3h6v3h-6v-2h-6Z",
      blue,
    )}
    {block(side ? "M34-55h2v5h-2Z" : away ? "M33-56h3v4h-3Z" : "M32-53h3v3h-3Z", paleBlue)}
  </>;
}

export function SahurRangedPart({kind, view, part}: SahurArtProps) {
  if (kind !== "gunner" && kind !== "marksman" && kind !== "demolisher") return null;
  if (part === "body") {
    if (kind === "gunner") return <Holster view={view} />;
    if (kind === "marksman") return <SniperCape view={view} />;
    return <ThrowerKit view={view} />;
  }
  if (part !== "weapon") return null;
  return <>
    <WeaponArm view={view} />
    {kind === "gunner" && <Pistol view={view} />}
    {kind === "marksman" && <LongGun view={view} />}
    <Hand />
  </>;
}

export function SahurPayload({kind}: ItemProps) {
  if (kind !== "demolisher") return null;
  // Held separately by the animator, and not drawn after release.
  return <g transform="translate(30 -46)">
    {block("M-6-5h5v-5h3v-3h5v4H4v4h6v3h2v10H8v3H-5V8h-3V-2h2Z", edge)}
    {block("M-5-3h5v2h3v-3h5v3h2v7H7v2H-5Z", red)}
    {block("M-5-3h4v6h-4Zm8-1h4v7H3Z", terracotta)}
    {block("M-6 2h15v3H-6Z", clasp)}
    {block("M3-12h3v3H3Z", wheat)}
  </g>;
}

// Flash anchors are the bore for the exact manually drawn projection, and
// this group shares every transform with the weapon whose muzzle it belongs to.
const muzzles: Record<View, readonly [number, number, number, number, number]> = {
  front: [28, -42, 28, -42, 0],
  back: [28, -62, 28, -68, 0],
  side: [50, -42, 63, -45, 0],
  quarter: [47, -38, 61, -38, 18],
  away: [49, -53, 64, -59, -21],
};

export function SahurMuzzle({kind, view}: ItemProps) {
  if (kind !== "gunner" && kind !== "marksman") return null;
  const [shortX, shortY, longX, longY, angle] = muzzles[view];
  const long = kind === "marksman";
  const x = long ? longX : shortX;
  const y = long ? longY : shortY;
  return <g transform={`translate(${x} ${y}) rotate(${angle})`}>
    {end(view) ? <>
      {block("M-2-8h4v4h4v-2h3v5H6v3h3v4H3v3h-5V6h-5V2h-2v-4h5v-2h2Z", "#e98747")}
      {block("M-2-4h4v3h4v3H2v4h-4V3h-3v-4h3Z", "#ffcb68")}
      {block("M-2-2h4v4h-4Z", "#fff2be")}
    </> : <>
      {block("M-1-3h4v-4h4v3h4v3h6v2h-6v3H7v4H4V4h-5Z", "#e98747")}
      {block("M0-2h5v-2h3v3h5v2H8v3H5V2H0Z", "#ffcb68")}
      {block("M0-1h6v2H0Z", "#fff2be")}
    </>}
  </g>;
}
