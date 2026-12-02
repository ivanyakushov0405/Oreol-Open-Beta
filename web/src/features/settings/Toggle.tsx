export function Toggle({ on, onChange, disabled, labelledBy }: { on: boolean; onChange?: (v: boolean) => void; disabled?: boolean; labelledBy?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-labelledby={labelledBy}
      disabled={disabled}
      className={'toggle' + (on ? ' on' : '')}
      style={disabled ? { opacity: 0.5 } : undefined}
      onClick={() => onChange?.(!on)}
    />
  );
}
