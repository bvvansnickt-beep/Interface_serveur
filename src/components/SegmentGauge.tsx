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
  const accessibleValue = bounded === null ? "Mesure indisponible" : displayValue + (suffix ? " " + suffix : "");
  return (
    <div className="gauge-row" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={bounded ?? undefined} aria-valuetext={accessibleValue}>
      <div className="gauge-readout"><span className="gauge-label">{label}</span><span className={"gauge-value mono tone-" + color}>{displayValue}{suffix && value !== null ? " " + suffix : ""}</span></div>
      <div className="gauge-track" aria-hidden="true">{Array.from({ length: segments }, (_, index) => <span key={index} className={"gauge-segment " + (index < litCount ? "is-lit tone-" + color : "")} />)}</div>
      <div className="gauge-foot"><span>{litCount.toString().padStart(2, "0")} / {segments}</span><span>{bounded === null ? "N/A" : "LIVE"}</span></div>
    </div>
  );
}
