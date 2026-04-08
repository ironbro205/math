import React, { useRef, useState, useEffect } from 'react';
import { useStore, Point } from '../store';
import { snapToGrid, findSmallestEnclosingPolygon, distance, isPointInPolygon } from '../utils/geometry';

export const Canvas2D: React.FC = () => {
  const { tool, lines, faces, addLine, addFace, removeLine, removeFace, saveHistory, zoom, pan, setPan, fillColor } = useStore();
  const svgRef = useRef<SVGSVGElement>(null);

  const [isDrawing, setIsDrawing] = useState(false);
  const [currentLine, setCurrentLine] = useState<{ p1: Point, p2: Point } | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [lastPanPoint, setLastPanPoint] = useState<Point | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isDrawing) {
        setIsDrawing(false);
        setCurrentLine(null);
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
      } else {
        setIsDrawing(true);
        setCurrentLine({ p1: snapped, p2: snapped });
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
  };

  const handlePointerUp = () => {
    setIsPanning(false);
    setLastPanPoint(null);
    if (!isDrawing || !currentLine) return;

    if (currentLine.p1.x !== currentLine.p2.x || currentLine.p1.y !== currentLine.p2.y) {
      saveHistory();
      addLine({
        id: Date.now().toString(),
        p1: currentLine.p1,
        p2: currentLine.p2,
        type: tool as 'solid' | 'dashed'
      });
      setIsDrawing(false);
      setCurrentLine(null);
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
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(0,0,0,0.08)" strokeWidth="1"/>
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
      </g>
    </svg>
  );
};
