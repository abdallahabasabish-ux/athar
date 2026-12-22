import type { ReactNode } from 'react';

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="switch"
      onClick={() => onChange(!checked)}
    />
  );
}

export function Slider({
  value,
  onChange,
  label,
  disabled,
}: {
  value: number;
  onChange: (value: number) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <input
      type="range"
      className="slider"
      min={0}
      max={1}
      step={0.01}
      value={value}
      disabled={disabled}
      aria-label={label}
      style={{ ['--fill' as string]: `${Math.round(value * 100)}%` }}
      onChange={(event) => onChange(Number(event.target.value))}
    />
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string; icon?: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={`seg ${value === option.value ? 'active' : ''}`}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Row({
  label,
  description,
  children,
  stacked,
}: {
  label: string;
  description?: string;
  children: ReactNode;
  stacked?: boolean;
}) {
  return (
    <div className={`row ${stacked ? 'stacked' : ''}`}>
      <div className="row-main">
        <div className="row-label">{label}</div>
        {description ? <div className="row-desc">{description}</div> : null}
      </div>
      <div className="row-control">{children}</div>
    </div>
  );
}
