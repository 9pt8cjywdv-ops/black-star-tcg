// The site-wide starburst: rays fan out from the logo star behind every page.
const CX = 58;
const CY = 92;
const RAYS = Array.from({ length: 72 }, (_, i) => {
  const a = (i * 2 * Math.PI) / 72;
  const r1 = 40 + (i % 3) * 8;
  return {
    x1: CX + r1 * Math.cos(a),
    y1: CY + r1 * Math.sin(a),
    x2: CX + 2600 * Math.cos(a),
    y2: CY + 2600 * Math.sin(a),
    color: i % 4 ? "#F5C542" : "#4FD1FF",
    opacity: i % 2 ? 0.32 : 0.16,
    width: i % 4 === 0 ? 1.5 : 1,
  };
});

function starPoints(x: number, y: number, r: number) {
  return Array.from({ length: 10 }, (_, k) => {
    const rr = k % 2 === 0 ? r : r * 0.4;
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    return `${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}

// Fixed positions so the server and browser render the same thing.
const SPARKS: [number, number, number, string][] = [
  [540, 160, 4, "#4FD1FF"], [880, 240, 5, "#F5C542"], [1180, 140, 3, "#F4F4F7"], [1320, 420, 6, "#4FD1FF"],
  [640, 520, 4, "#F5C542"], [1010, 610, 3, "#F4F4F7"], [420, 760, 5, "#4FD1FF"], [1240, 780, 4, "#F5C542"],
  [760, 860, 3, "#F4F4F7"], [300, 330, 4, "#F5C542"], [1400, 260, 3, "#F4F4F7"], [960, 420, 4, "#4FD1FF"],
];

export function StarBackdrop() {
  return (
    <svg
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMinYMin slice"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
    >
      {RAYS.map((r, i) => (
        <line
          key={i}
          x1={r.x1.toFixed(0)}
          y1={r.y1.toFixed(0)}
          x2={r.x2.toFixed(0)}
          y2={r.y2.toFixed(0)}
          stroke={r.color}
          strokeOpacity={r.opacity}
          strokeWidth={r.width}
        />
      ))}
      {SPARKS.map(([x, y, s, c], i) => (
        <polygon key={i} points={starPoints(x, y, s)} fill={c} opacity={0.45} />
      ))}
    </svg>
  );
}

export function StarIcon({ size = 34, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <polygon
        points="12,2 14.9,8.6 22,9.3 16.6,14 18.2,21 12,17.3 5.8,21 7.4,14 2,9.3 9.1,8.6"
        fill="#0A0A0F"
        stroke="#F5C542"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}
