/** Dependency-free SVG chart of hourly response times. */
export function ResponseChart({ data }: { data: { t: string; ms: number | null; fails: number }[] }) {
  if (data.length < 2)
    return <p className="text-sm text-ink-3 py-10 text-center">The chart appears once there are a couple of hours of checks.</p>;
  const W = 800, H = 180, P = { l: 44, r: 8, t: 10, b: 22 };
  const max = Math.max(200, ...data.map((d) => d.ms ?? 0));
  const yMax = Math.ceil(max / 200) * 200;
  const x = (i: number) => P.l + (i / (data.length - 1)) * (W - P.l - P.r);
  const y = (v: number) => P.t + (1 - v / yMax) * (H - P.t - P.b);
  const pts = data.map((d, i) => (d.ms == null ? null : `${x(i)},${y(d.ms)}`));
  const segments: string[][] = [[]];
  pts.forEach((p) => (p ? segments[segments.length - 1].push(p) : segments.push([])));
  const ticks = [0, yMax / 2, yMax];
  const fmtHour = (t: string) => new Date(t).toLocaleString("en-GB", { hour: "2-digit", day: "numeric", timeZone: "UTC" });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Response time chart">
      {ticks.map((v) => (
        <g key={v}>
          <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke="#e4e2dc" />
          <text x={P.l - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#8a8f99" className="num">{v}ms</text>
        </g>
      ))}
      {data.map((d, i) => d.fails > 0 && (
        <rect key={i} x={x(i) - 3} y={P.t} width={6} height={H - P.t - P.b} fill="#c03221" opacity={0.15} />
      ))}
      {segments.filter((s) => s.length > 1).map((s, i) => (
        <polyline key={i} points={s.join(" ")} fill="none" stroke="#0f6b4f" strokeWidth={2} strokeLinejoin="round" />
      ))}
      {[0, Math.floor(data.length / 2), data.length - 1].map((i) => (
        <text key={i} x={x(i)} y={H - 4} textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"} fontSize="11" fill="#8a8f99">
          {fmtHour(data[i].t)}
        </text>
      ))}
    </svg>
  );
}
