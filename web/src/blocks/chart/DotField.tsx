import { linePath, type Point } from "./geometry";

// Group circles by appearance to keep large fields small enough to render and export as SVG.
export const FIELD_PITCH = 6;
const DEPTH_STEPS = 24;
const MIN_RADIUS = 0.55;
export const FIELD_RADIUS = 2.25;

/** Tiny connector dots follow the line. Larger dots mark the measured positions; the one under the pointer grows. */
export function LineDots({ points, colour, stepped, pitch = FIELD_PITCH, className, active = null }: {
  points: Point[]; colour: string; stepped?: boolean; pitch?: number; className?: string; active?: number | null;
}) {
  return (
    <g aria-hidden="true">
      {points.length > 1 && (
        <path d={linePath(points, stepped)} fill="none" stroke={colour} strokeWidth={FIELD_RADIUS * 0.9}
          strokeLinecap="round" strokeDasharray={`0.1 ${pitch - 0.1}`} strokeDashoffset={-pitch / 2}
          className={className} opacity="1" />
      )}
      {points.map(([x, y], i) => {
        const r = FIELD_RADIUS * 1.18 * (i === active ? 1.5 : 1);
        return <circle key={i} cx={x} cy={y} r={+r.toFixed(2)} fill={colour} strokeWidth={+(r * 0.6).toFixed(2)}
          className="hb-chart-observation" />;
      })}
    </g>
  );
}

export function gridCoordinate(value: number, origin: number): number {
  return origin + Math.round((value - origin) / FIELD_PITCH) * FIELD_PITCH;
}

type Dots = Map<number, string[]>;

export function addFieldDot(dots: Dots, x: number, y: number, depth: number, scale = 1) {
  const step = Math.round(Math.min(1, Math.max(0, depth)) * DEPTH_STEPS);
  const strength = (step / DEPTH_STEPS) ** 0.85;
  const r = +((MIN_RADIUS + (FIELD_RADIUS - MIN_RADIUS) * strength) * scale).toFixed(2);
  const circle = `M${x},${y}m-${r},0a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 -${2 * r},0Z`;
  const bucket = dots.get(step);
  if (bucket) bucket.push(circle);
  else dots.set(step, [circle]);
}

export function fieldDotPaths(dots: Dots) {
  return [...dots].map(([step, circles]) => ({
    d: circles.join(""), opacity: 0.16 + 0.84 * (step / DEPTH_STEPS) ** 0.85,
  }));
}

export function FieldDots({ dots, colour, opacity = 1, className }: { dots: Dots; colour: string; opacity?: number; className?: string }) {
  return fieldDotPaths(dots).map((path, i) => (
    <path key={i} className={className} d={path.d} fill={colour} opacity={opacity * path.opacity} />
  ));
}

/** Rows of whole dots that brighten from the baseline towards the end. */
export function barDots(from: number, to: number, center: number, width: number, horizontal = false): Dots {
  const dots: Dots = new Map();
  const length = Math.abs(to - from);
  if (!Number.isFinite(length) || !Number.isFinite(width) || !(length > 0 && width > 0)) return dots;
  const rows = Math.max(1, Math.floor(length / FIELD_PITCH));
  const columns = Math.max(1, Math.floor(width / FIELD_PITCH));
  const direction = Math.sign(to - from);
  const stride = Math.min(length, FIELD_PITCH);
  const scale = Math.min(1, Math.min(length, width) / FIELD_PITCH);
  for (let row = 0; row < rows; row++) {
    const along = from + direction * ((row + 0.5) * stride);
    for (let col = 0; col < columns; col++) {
      const across = center + (col - (columns - 1) / 2) * FIELD_PITCH;
      addFieldDot(dots, horizontal ? along : across, horizontal ? across : along, (row + 1) / rows, scale);
    }
  }
  return dots;
}

/** Sample a run at sub-grid intervals, keeping at most one dot in each grid cell. */
export function traceDots(points: [number, number][], originX: number, originY: number, stepped = false): Dots {
  const dots: Dots = new Map();
  const seen = new Set<string>();
  function segment(x0: number, y0: number, x1: number, y1: number) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / (FIELD_PITCH * 0.45)));
    if (!Number.isFinite(steps)) return;
    for (let i = 0; i <= steps; i++) {
      const x = Math.round((x0 + (x1 - x0) * i / steps - originX) / FIELD_PITCH);
      const y = Math.round((y0 + (y1 - y0) * i / steps - originY) / FIELD_PITCH);
      const key = `${x}:${y}`;
      if (seen.has(key)) continue;
      seen.add(key);
      addFieldDot(dots, originX + x * FIELD_PITCH, originY + y * FIELD_PITCH, 1);
    }
  }
  if (points.length === 1) {
    const [x, y] = points[0];
    segment(x, y, x, y);
  }
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    if (stepped) {
      segment(x0, y0, x1, y0);
      segment(x1, y0, x1, y1);
    } else {
      segment(x0, y0, x1, y1);
    }
  }
  return dots;
}
