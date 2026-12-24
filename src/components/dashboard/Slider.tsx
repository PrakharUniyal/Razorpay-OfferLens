export function Slider({ label, value, display, min, max, step, ends, disabled, onChange }: {
  label: string; value: number; display: string; min: number; max: number; step: number; ends: [string, string]; disabled?: boolean; onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-4"><span className="text-sm">{label}</span><span className="text-lg font-bold tabular-nums">{display}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} disabled={disabled} aria-valuetext={display} onChange={(e) => onChange(Number(e.target.value))} className="mt-2 w-full accent-blue" />
      <span className="flex justify-between text-xs text-muted" aria-hidden="true"><span>{ends[0]}</span><span>{ends[1]}</span></span>
    </label>
  );
}
