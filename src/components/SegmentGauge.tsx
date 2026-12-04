import { getLoadColor } from "@/lib/metrics-format";

interface SegmentGaugeProps {
  label: string;
  value: number | null;
  suffix?: string;
  displayValue: string;
  segments?: number;
}

export function SegmentGauge({ label, value, suffix = "%", displayValue, segments = 20 }: SegmentGaugeProps): React.JSX.Element {
  const bounded = value === null ? null : Math.max(0, Math.min(100, value));
  const litCount = bounded === null ? 0 : Math.round((bounded / 100) * segments);
  const color = getLoadColor(bounded);
  return (
    <div className="gauge-row" aria-label={`${label} : ${displayValue}${suffix ? ` ${suffix}` : ""}; ${litCount} segments allumés sur ${segments}`}>
      <div className="gauge-readout"><span className="gauge-label">{label}</span><span className={`gauge-value mono tone-${color}`}>{displayValue}{suffix && value !== null ? ` ${suffix}` : ""}</span></div>
      <div className="gauge-track" aria-hidden="true">{Array.from({ length: segments }, (_, index) => <span key={index} className={`gauge-segment ${index < litCount ? `is-lit tone-${color}` : ""}`} />)}</div>
      <div className="gauge-foot"><span>{litCount.toString().padStart(2, "0")} / {segments}</span><span>{value === null ? "NO DATA" : "LIVE"}</span></div>
    </div>
  );
}
