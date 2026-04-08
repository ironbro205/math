import React, { useRef, useState, useEffect } from 'react';
import { useStore, Point } from '../store';
import { snapToGrid, findSmallestEnclosingPolygon, distance, isPointInPolygon } from '../utils/geometry';

export const Canvas2D: React.FC = () => {
  const { tool, lines, faces, addLine, addFace, removeLine, removeFace, saveHistory, zoom, pan, setPan, fillColor } = useStore();
  const svgRef = useRef<SVGSVGElement>(null);

  const [isDrawing, setIsDrawing] = useState(false);
  const [currentLine, setCurrentLine] = useState<{ p1: Point, p2: Point } | null>(null);
  // True if the pointer actually moved to a different grid cell while
  // held down (= user is dragging). Lets us distinguish a DRAG gesture
  // (finalize on pointerup) from a TAP (wait for a second tap to finish
  // the line). Needed for mobile/tablet where a "tap" may carry a few
  // pixels of jitter between pointerdown and pointerup.
  const [didDrag, setDidDrag] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [lastPanPoint, setLastPanPoint] = useState<Point | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isDrawing) {
        setIsDrawing(false);
        setCurrentLine(null);
        setDidDrag(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDrawing]);

  const getMouseCoords = (e: React.PointerEvent): Point => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const rect = svgRef.current.getBoundingClientRect();
    const svgX = e.clientX - rect.left;
    const svgY = e.clientY - rect.top;
    return {
      x: (svgX - pan.x) / zoom,
      y: (svgY - pan.y) / zoom
    };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button === 1 || (e.button === 0 && tool === 'select')) {
      setIsPanning(true);
      setLastPanPoint({ x: e.clientX, y: e.clientY });
      return;
    }

    if (e.button !== 0) return;

    const pt = getMouseCoords(e);
    const snapped = snapToGrid(pt);

    if (tool === 'solid' || tool === 'dashed') {
      if (isDrawing && currentLine) {
        // Second tap/click — finalize the line from the stored start
        // point to the new tap location.
        if (currentLine.p1.x !== snapped.x || currentLine.p1.y !== snapped.y) {
          saveHistory();
          addLine({
            id: Date.now().toString(),
            p1: currentLine.p1,
            p2: snapped,
            type: tool as 'solid' | 'dashed'
          });
        }
        setIsDrawing(false);
        setCurrentLine(null);
        setDidDrag(false);
      } else {
        // First tap/click — start a new line
        setIsDrawing(true);
        setCurrentLine({ p1: snapped, p2: snapped });
        setDidDrag(false);
      }
    } else if (tool === 'fill') {
      const polygon = findSmallestEnclosingPolygon(lines, pt);
      if (polygon) {
        saveHistory();
        addFace({
          id: Date.now().toString(),
          points: polygon,
          color: fillColor
        });
      }
    } else if (tool === 'erase') {
      let erased = false;
      for (const line of lines) {
        const l2 = Math.pow(line.p1.x - line.p2.x, 2) + Math.pow(line.p1.y - line.p2.y, 2);
        let t = ((pt.x - line.p1.x) * (line.p2.x - line.p1.x) + (pt.y - line.p1.y) * (line.p2.y - line.p1.y)) / l2;
        t = Math.max(0, Math.min(1, t));
        const proj = { x: line.p1.x + t * (line.p2.x - line.p1.x), y: line.p1.y + t * (line.p2.y - line.p1.y) };
        if (distance(pt, proj) < 10 / zoom) {
          saveHistory();
          removeLine(line.id);
          erased = true;
          break;
        }
      }
      if (!erased) {
        for (const face of faces) {
          if (isPointInPolygon(pt, face.points)) {
            saveHistory();
            removeFace(face.id);
            break;
          }
        }
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (isPanning && lastPanPoint) {
      const dx = e.clientX - lastPanPoint.x;
      const dy = e.clientY - lastPanPoint.y;
      setPan({ x: pan.x + dx, y: pan.y + dy });
      setLastPanPoint({ x: e.clientX, y: e.clientY });
      return;
    }

    if (!isDrawing || !currentLine) return;
    const pt = getMouseCoords(e);
    const snapped = snapToGrid(pt);
    setCurrentLine({ ...currentLine, p2: snapped });
    // Mark as a drag only once the pointer reaches a DIFFERENT grid cell
    // than the start point — small jitter during a tap should not count.
    if (currentLine.p1.x !== snapped.x || currentLine.p1.y !== snapped.y) {
      if (!didDrag) setDidDrag(true);
    }
  };

  const handlePointerUp = () => {
    setIsPanning(false);
    setLastPanPoint(null);
    if (!isDrawing || !currentLine) return;

    // Only finalize on pointerup if the user was DRAGGING. For a tap
    // (no drag detected) we leave the state alone so a second tap can
    // complete the line. This is what enables two-tap drawing on mobile.
    if (didDrag &&
        (currentLine.p1.x !== currentLine.p2.x || currentLine.p1.y !== currentLine.p2.y)) {
      saveHistory();
      addLine({
        id: Date.now().toString(),
        p1: currentLine.p1,
        p2: currentLine.p2,
        type: tool as 'solid' | 'dashed'
      });
      setIsDrawing(false);
      setCurrentLine(null);
      setDidDrag(false);
    }
  };

  return (
    <svg
      ref={svgRef}
      className={`w-full h-full touch-none select-none ${tool === 'select' ? 'cursor-grab' : 'cursor-crosshair'} ${isPanning ? 'cursor-grabbing' : ''}`}
      style={{ touchAction: 'none' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      <defs>
        <pattern id="grid" width={40} height={40} patternUnits="userSpaceOnUse">
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(0,0,0,0.18)" strokeWidth="1"/>
        </pattern>
      </defs>

      <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
        <rect width="10000" height="10000" x="-5000" y="-5000" fill="url(#grid)" />

        {faces.map(f => (
          <polygon
            key={f.id}
            points={f.points.map(p => `${p.x},${p.y}`).join(' ')}
            fill={f.color}
            fillOpacity={f.color.startsWith('#') ? 0.4 : 1}
            stroke="none"
          />
        ))}

        {lines.map(l => (
          <line
            key={l.id}
            x1={l.p1.x} y1={l.p1.y} x2={l.p2.x} y2={l.p2.y}
            stroke={l.type === 'dashed' ? '#9ca3af' : '#1f2937'}
            strokeWidth={4 / zoom}
            strokeDasharray={l.type === 'dashed' ? `${8/zoom} ${8/zoom}` : 'none'}
            strokeLinecap="round"
          />
        ))}

        {/* Length labels on edges that carry one. If the line has an
            explicit `labelOffset` (set by starter templates so labels sit
            outside their polygon), use it. Otherwise fall back to the
            +y perpendicular side. */}
        {lines.filter(l => l.label).map(l => {
          const mx = (l.p1.x + l.p2.x) / 2;
          const my = (l.p1.y + l.p2.y) / 2;
          let nx: number;
          let ny: number;
          if (l.labelOffset) {
            nx = l.labelOffset.x;
            ny = l.labelOffset.y;
          } else {
            const dx = l.p2.x - l.p1.x;
            const dy = l.p2.y - l.p1.y;
            const len = Math.hypot(dx, dy) || 1;
            nx = -dy / len;
            ny = dx / len;
            if (ny < 0) { nx = -nx; ny = -ny; }
          }
          const off = 20 / zoom;
          const tx = mx + nx * off;
          const ty = my + ny * off;
          return (
            <text
              key={`lbl_${l.id}`}
              x={tx}
              y={ty}
              fontSize={15 / zoom}
              fill="#dc2626"
              textAnchor="middle"
              dominantBaseline="middle"
              fontWeight="700"
              style={{ userSelect: 'none', pointerEvents: 'none' }}
            >
              {l.label}
            </text>
          );
        })}

        {currentLine && (
          <line
            x1={currentLine.p1.x} y1={currentLine.p1.y} x2={currentLine.p2.x} y2={currentLine.p2.y}
            stroke={tool === 'dashed' ? '#9ca3af' : '#1f2937'}
            strokeWidth={4 / zoom}
            strokeDasharray={tool === 'dashed' ? `${8/zoom} ${8/zoom}` : 'none'}
            strokeLinecap="round"
            opacity={0.5}
          />
        )}

        {/* Start-point marker. Visible after the FIRST tap/click when
            using the solid or dashed tool, so users know their start
            point was registered and they should tap again to finish.
            Especially important on mobile/tablet where there's no
            hovering preview between the two taps. */}
        {isDrawing && currentLine && (tool === 'solid' || tool === 'dashed') && (
          <circle
            cx={currentLine.p1.x}
            cy={currentLine.p1.y}
            r={9 / zoom}
            fill="#3b82f6"
            stroke="#ffffff"
            strokeWidth={2.5 / zoom}
            style={{ pointerEvents: 'none' }}
          />
        )}
      </g>

      {/* Fixed legend — stays in screen coordinates regardless of pan/zoom */}
      <g style={{ pointerEvents: 'none' }}>
        <rect
          x={12}
          y={12}
          width={132}
          height={32}
          rx={8}
          fill="rgba(255,255,255,0.92)"
          stroke="rgba(0,0,0,0.15)"
          strokeWidth={1}
        />
        <text
          x={78}
          y={32}
          textAnchor="middle"
          fontSize={14}
          fontWeight="700"
          fill="#1f2937"
          style={{ userSelect: 'none' }}
        >
          모눈 1칸 = 1cm
        </text>
      </g>
    </svg>
  );
};
