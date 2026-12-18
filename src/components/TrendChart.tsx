import { formatMonth, shortMonth } from "@/lib/months";

export interface TrendPoint {
  month: string;
  average: number;
}

/**
 * Small SVG line chart of monthly average scores (1–5).
 * Decorative only — an accessible summary is provided alongside.
 */
export default function TrendChart({ points }: { points: TrendPoint[] }) {
  const width = 600;
  const height = 170;
  const padX = 28;
  const padTop = 16;
  const padBottom = 30;

  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;

  const xFor = (index: number) =>
    points.length === 1
      ? padX + innerW / 2
      : padX + (index * innerW) / (points.length - 1);
  const yFor = (value: number) => padTop + innerH - ((value - 1) / 4) * innerH;

  const path = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xFor(i).toFixed(1)} ${yFor(p.average).toFixed(1)}`)
    .join(" ");

  const area =
    points.length > 1
      ? `${path} L ${xFor(points.length - 1).toFixed(1)} ${(padTop + innerH).toFixed(
          1
        )} L ${xFor(0).toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
      : null;

  const gridLines = [1, 2, 3, 4, 5];

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Trend of monthly average scores: ${points
          .map((p) => `${formatMonth(p.month)} ${p.average.toFixed(1)}`)
          .join(", ")}`}
      >
        {gridLines.map((g) => (
          <g key={g}>
            <line
              x1={padX}
              x2={width - padX}
              y1={yFor(g)}
              y2={yFor(g)}
              stroke="#dbe4f0"
              strokeWidth="1"
              strokeDasharray={g === 1 || g === 5 ? "0" : "4 4"}
            />
            <text x={8} y={yFor(g) + 4} fontSize="10" fill="#64748b">
              {g}
            </text>
          </g>
        ))}

        {area && <path d={area} fill="#f97316" fillOpacity="0.12" />}
        <path
          d={path}
          fill="none"
          stroke="#f97316"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((p, i) => (
          <g key={p.month}>
            <circle cx={xFor(i)} cy={yFor(p.average)} r="5" fill="#fff" stroke="#f97316" strokeWidth="3" />
            <text
              x={xFor(i)}
              y={height - 8}
              fontSize="11"
              fill="#475569"
              textAnchor="middle"
            >
              {shortMonth(p.month)}
            </text>
            <text
              x={xFor(i)}
              y={yFor(p.average) - 12}
              fontSize="11"
              fontWeight="600"
              fill="#16335a"
              textAnchor="middle"
            >
              {p.average.toFixed(1)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
