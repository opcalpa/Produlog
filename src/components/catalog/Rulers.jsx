import { useMemo } from 'react';

const RULER_SIZE = 20;
const MM_TO_PX = 3.78;

function generateTicks(lengthMm, zoom) {
  const ticks = [];
  const step = 10; // Every 10mm
  for (let mm = 0; mm <= lengthMm; mm += step) {
    const pos = mm * MM_TO_PX * zoom;
    const isMajor = mm % 50 === 0;
    ticks.push({ pos, label: isMajor ? mm : null, isMajor });
  }
  return ticks;
}

export function HorizontalRuler({ widthMm, zoom, offsetX = 0, marginMm = 0 }) {
  const ticks = useMemo(() => generateTicks(widthMm, zoom), [widthMm, zoom]);
  const marginPx = marginMm * MM_TO_PX * zoom;
  const totalWidth = widthMm * MM_TO_PX * zoom;

  return (
    <div
      className="sticky top-0 z-30 select-none pointer-events-none"
      style={{ height: RULER_SIZE, marginLeft: offsetX }}
    >
      <div style={{ position: 'relative', width: totalWidth, height: RULER_SIZE }}>
        {/* Ruler background */}
        <div className="absolute inset-0" style={{ background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)' }} />

        {/* Margin indicators */}
        {marginMm > 0 && (
          <>
            <div className="absolute top-0 bottom-0" style={{ left: 0, width: marginPx, backgroundColor: 'rgba(99, 102, 241, 0.08)' }} />
            <div className="absolute top-0 bottom-0" style={{ right: 0, width: marginPx, backgroundColor: 'rgba(99, 102, 241, 0.08)' }} />
            <div className="absolute top-0 bottom-0 border-r border-indigo-300 border-dashed" style={{ left: marginPx }} />
            <div className="absolute top-0 bottom-0 border-l border-indigo-300 border-dashed" style={{ left: totalWidth - marginPx }} />
          </>
        )}

        {/* Tick marks */}
        {ticks.map((tick, i) => (
          <div key={i} className="absolute" style={{ left: tick.pos, top: 0, height: RULER_SIZE }}>
            <div
              style={{ background: tick.isMajor ? 'var(--fg-3)' : 'var(--rule-2)', width: 1, height: tick.isMajor ? 10 : 6, position: 'absolute', bottom: 0 }}
            />
            {tick.label !== null && (
              <span
                className="absolute"
                style={{ fontSize: 8, left: 3, top: 1, whiteSpace: 'nowrap', fontFamily: 'system-ui', color: 'var(--fg-3)' }}
              >
                {tick.label}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function VerticalRuler({ heightMm, zoom, offsetY = 0, marginMm = 0 }) {
  const ticks = useMemo(() => generateTicks(heightMm, zoom), [heightMm, zoom]);
  const marginPx = marginMm * MM_TO_PX * zoom;
  const totalHeight = heightMm * MM_TO_PX * zoom;

  return (
    <div
      className="sticky left-0 z-30 select-none pointer-events-none"
      style={{ width: RULER_SIZE, position: 'absolute', top: offsetY, height: totalHeight }}
    >
      {/* Ruler background */}
      <div className="absolute inset-0" style={{ background: 'var(--bg-2)', borderRight: '1px solid var(--rule)' }} />

      {/* Margin indicators */}
      {marginMm > 0 && (
        <>
          <div className="absolute left-0 right-0" style={{ top: 0, height: marginPx, backgroundColor: 'rgba(99, 102, 241, 0.08)' }} />
          <div className="absolute left-0 right-0" style={{ bottom: 0, height: marginPx, backgroundColor: 'rgba(99, 102, 241, 0.08)' }} />
          <div className="absolute left-0 right-0 border-b border-indigo-300 border-dashed" style={{ top: marginPx }} />
          <div className="absolute left-0 right-0 border-t border-indigo-300 border-dashed" style={{ top: totalHeight - marginPx }} />
        </>
      )}

      {/* Tick marks */}
      {ticks.map((tick, i) => (
        <div key={i} className="absolute" style={{ top: tick.pos, left: 0, width: RULER_SIZE }}>
          <div
            style={{ background: tick.isMajor ? 'var(--fg-3)' : 'var(--rule-2)', height: 1, width: tick.isMajor ? 10 : 6, position: 'absolute', right: 0 }}
          />
          {tick.label !== null && (
            <span
              className="absolute"
              style={{
                fontSize: 8, top: 2, left: 2, color: 'var(--fg-3)',
                whiteSpace: 'nowrap', fontFamily: 'system-ui',
                transform: 'rotate(-90deg)', transformOrigin: 'left top',
              }}
            >
              {tick.label}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

export function MarginGuides({ widthPx, heightPx, marginPx, zoom }) {
  const m = marginPx * zoom;
  const w = widthPx * zoom;
  const h = heightPx * zoom;

  return (
    <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 5 }}>
      {/* Top margin */}
      <div className="absolute border-b border-dashed border-indigo-300/40" style={{ top: m, left: m, right: w - (widthPx * zoom - m) }} />
      {/* Bottom margin */}
      <div className="absolute border-t border-dashed border-indigo-300/40" style={{ bottom: m, left: 0, right: 0 }} />
      {/* Left margin */}
      <div className="absolute border-r border-dashed border-indigo-300/40" style={{ left: m, top: 0, bottom: 0 }} />
      {/* Right margin */}
      <div className="absolute border-l border-dashed border-indigo-300/40" style={{ right: m, top: 0, bottom: 0 }} />
    </div>
  );
}

export function RulerCorner() {
  return (
    <div
      className="sticky top-0 left-0 z-40 flex items-center justify-center"
      style={{ width: RULER_SIZE, height: RULER_SIZE, background: 'var(--bg-2)', borderRight: '1px solid var(--rule)', borderBottom: '1px solid var(--rule)' }}
    >
      <span className="text-gray-400" style={{ fontSize: 7 }}>mm</span>
    </div>
  );
}
