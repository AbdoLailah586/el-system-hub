import * as React from "react";
import { cn } from "@/lib/utils";

export function SparklineAreaChart({
  values,
  labels,
}: {
  values: number[];
  labels: string[];
}) {
  if (values.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center rounded border border-dashed border-border text-xs text-ink-muted">
        —
      </div>
    );
  }

  const maxVal = Math.max(...values, 1);
  const width = 560;
  const height = 140;
  const stepX = values.length > 1 ? width / (values.length - 1) : width;

  const pts = values.map((v, idx) => {
    const x = idx * stepX;
    const y = height - 16 - (v / maxVal) * (height - 32);
    return { x, y };
  });

  const lineD = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  const areaD = `${lineD} L ${pts[pts.length - 1].x} ${height} L 0 ${height} Z`;

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height + 24}`} className="w-full h-44 overflow-visible">
        <defs>
          <linearGradient id="eshChartGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#177B63" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#177B63" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g stroke="#E8EDF0" strokeWidth="1">
          <line x1="0" y1="24" x2={width} y2="24" />
          <line x1="0" y1="74" x2={width} y2="74" />
          <line x1="0" y1="124" x2={width} y2="124" />
        </g>
        <path d={areaD} fill="url(#eshChartGrad)" />
        <path d={lineD} fill="none" stroke="#177B63" strokeWidth="2.5" strokeLinecap="round" />
        {pts.map((p, idx) => (
          <circle key={idx} cx={p.x} cy={p.y} r="3.5" fill="#177B63" stroke="#FFFFFF" strokeWidth="1.5" />
        ))}
        {labels.map((lbl, idx) => (
          <text
            key={idx}
            x={idx * stepX}
            y={height + 16}
            fontSize="11"
            fill="#5B6778"
            textAnchor={idx === 0 ? "start" : idx === labels.length - 1 ? "end" : "middle"}
          >
            {lbl}
          </text>
        ))}
      </svg>
    </div>
  );
}

export function QuotaProgressBar({
  label,
  consumed,
  limit,
  unit,
}: {
  label: string;
  consumed: number;
  limit: number;
  unit?: string;
}) {
  const unlimited = limit < 0;
  const pct = unlimited || limit === 0 ? 0 : Math.min(100, Math.round((consumed / limit) * 100));
  const barTone =
    pct >= 95
      ? "bg-danger"
      : pct >= 85
      ? "bg-warning"
      : "bg-primary";

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-ink">{label}</span>
        <span className="font-mono text-ink-muted tabular-nums">
          {consumed} / {unlimited ? "∞" : limit} {unit || ""}
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-surface-container overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all duration-300", barTone)}
          style={{ width: `${unlimited ? 20 : pct}%` }}
        />
      </div>
    </div>
  );
}
