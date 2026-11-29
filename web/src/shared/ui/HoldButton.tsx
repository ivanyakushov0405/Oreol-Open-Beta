import { useEffect, useRef, useState, type ReactNode } from 'react';
import { t } from '../i18n';

/**
 * A button for irreversible actions: it fires only after being held for `ms`, filling from the left meanwhile.
 * Released early, the fill runs back. A quick click shows a hint to hold instead.
 */
export function HoldButton({
  onDone,
  disabled,
  children,
  ms = 1200,
  className = '',
}: {
  onDone: () => void;
  disabled?: boolean;
  children: ReactNode;
  ms?: number;
  className?: string;
}) {
  const [holding, setHolding] = useState(false);
  const [hint, setHint] = useState(false);
  // Stays filled after firing, while the action runs; cleared when the button is enabled again (e.g. on an error).
  const [done, setDone] = useState(false);
  const since = useRef(0);
  const hintTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(hintTimer.current), []);
  useEffect(() => {
    if (disabled) setHolding(false);
    else setDone(false);
  }, [disabled]);
  const start = () => {
    if (disabled || holding || done) return;
    since.current = performance.now();
    setHint(false);
    setHolding(true);
  };
  const stop = () => {
    if (!holding) return;
    setHolding(false);
    if (performance.now() - since.current < 300) {
      setHint(true);
      window.clearTimeout(hintTimer.current);
      hintTimer.current = window.setTimeout(() => setHint(false), 1400);
    }
  };
  // Both texts sit in one grid cell, so the button keeps its width when the hint shows.
  const label = (
    <>
      <span className={hint ? 'hold-alt' : undefined}>{children}</span>
      <span className={hint ? undefined : 'hold-alt'}>{t('Удерживайте')}</span>
    </>
  );
  return (
    <button
      type="button"
      className={'btn btn-hold' + (holding || done ? ' holding' : '') + (done ? ' done' : '') + (className ? ' ' + className : '')}
      style={{ '--hold-ms': `${ms}ms` } as React.CSSProperties}
      disabled={disabled}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        start();
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') stop();
      }}
      onBlur={stop}
      onContextMenu={(e) => e.preventDefault()}
      onTransitionEnd={(e) => {
        // The fill reaching the right edge is the moment the hold counts.
        if (holding && e.propertyName === 'transform' && (e.target as HTMLElement).classList.contains('hold-fill')) {
          setHolding(false);
          setDone(true);
          onDone();
        }
      }}
    >
      <span className="hold-fill" aria-hidden="true" />
      <span className="hold-label">{label}</span>
      <span className="hold-label on" aria-hidden="true">
        {label}
      </span>
    </button>
  );
}
