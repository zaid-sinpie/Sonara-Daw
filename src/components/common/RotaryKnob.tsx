import React, { useRef } from 'react';

interface RotaryKnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  size?: number;
  color?: string;
  onChange: (val: number) => void;
  formatValue?: (val: number) => string;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  label,
  value,
  min,
  max,
  step = 0.01,
  unit = '',
  size = 34,
  color = '#ff6b2b',
  onChange,
  formatValue,
}) => {
  const dragStartY = useRef<number | null>(null);
  const dragStartVal = useRef<number>(value);

  const clamped = Math.max(min, Math.min(max, value));
  const norm = max === min ? 0 : (clamped - min) / (max - min);
  const angle = -135 + norm * 270;

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    dragStartY.current = e.clientY;
    dragStartVal.current = clamped;

    const onMove = (ev: MouseEvent) => {
      if (dragStartY.current === null) return;
      const dy = dragStartY.current - ev.clientY;
      const sensitivity = ev.shiftKey ? 450 : 140;
      const delta = (dy / sensitivity) * (max - min);
      const raw = Math.max(min, Math.min(max, dragStartVal.current + delta));
      const stepped = Math.round(raw / step) * step;
      onChange(Number(stepped.toFixed(4)));
    };

    const onUp = () => {
      dragStartY.current = null;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleDoubleClick = () => {
    onChange((min + max) / 2);
  };

  const display = formatValue
    ? formatValue(clamped)
    : `${Math.abs(clamped) >= 100 ? Math.round(clamped) : clamped.toFixed(step >= 1 ? 0 : step >= 0.1 ? 1 : 2)}${unit}`;

  const r = size / 2 - 4;
  const cx = size / 2;
  const cy = size / 2;

  const polar = (deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };

  const startArc = polar(-135);
  const endArc = polar(135);
  const valArc = polar(angle);
  const largeArc = angle - -135 > 180 ? 1 : 0;

  return (
    <div
      className="flex flex-col items-center gap-0.5 select-none"
      title={`${label}: ${display} (Drag vertically, Shift for fine, Double-click reset)`}
    >
      <div
        onMouseDown={handleMouseDown}
        onDoubleClick={handleDoubleClick}
        className="relative cursor-ns-resize"
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <path
            d={`M ${startArc.x} ${startArc.y} A ${r} ${r} 0 1 1 ${endArc.x} ${endArc.y}`}
            fill="none"
            stroke="#2a2f3a"
            strokeWidth={3}
            strokeLinecap="round"
          />
          {norm > 0.005 && (
            <path
              d={`M ${startArc.x} ${startArc.y} A ${r} ${r} 0 ${largeArc} 1 ${valArc.x} ${valArc.y}`}
              fill="none"
              stroke={color}
              strokeWidth={3}
              strokeLinecap="round"
            />
          )}
          <circle cx={cx} cy={cy} r={r - 3.5} fill="#1b1e25" stroke="#363d4c" strokeWidth={1} />
          <line
            x1={cx}
            y1={cy}
            x2={cx + (r - 5) * Math.cos(((angle - 90) * Math.PI) / 180)}
            y2={cy + (r - 5) * Math.sin(((angle - 90) * Math.PI) / 180)}
            stroke="#e6e8ec"
            strokeWidth={1.8}
            strokeLinecap="round"
          />
        </svg>
      </div>
      {label && <span className="text-[10px] text-[#9aa2b1] leading-none truncate max-w-[58px]">{label}</span>}
      <span className="text-[9px] text-[#656d7c] tabular-nums leading-none">{display}</span>
    </div>
  );
};
