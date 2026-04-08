import { Point, Line } from '../store';

export function snapToGrid(p: Point, gridSize: number = 40): Point {
  return {
    x: Math.round(p.x / gridSize) * gridSize,
    y: Math.round(p.y / gridSize) * gridSize,
  };
}

export function distance(p1: Point, p2: Point) {
  return Math.hypot(p2.x - p1.x, p2.y - p1.y);
}

export function getIntersection(p1: Point, p2: Point, p3: Point, p4: Point): Point | null {
  const denom = (p4.y - p3.y) * (p2.x - p1.x) - (p4.x - p3.x) * (p2.y - p1.y);
  if (Math.abs(denom) < 0.001) return null;

  const ua = ((p4.x - p3.x) * (p1.y - p3.y) - (p4.y - p3.y) * (p1.x - p3.x)) / denom;
  const ub = ((p2.x - p1.x) * (p1.y - p3.y) - (p2.y - p1.y) * (p1.x - p3.x)) / denom;

  if (ua >= -0.01 && ua <= 1.01 && ub >= -0.01 && ub <= 1.01) {
    return {
      x: p1.x + ua * (p2.x - p1.x),
      y: p1.y + ua * (p2.y - p1.y)
    };
  }
  return null;
}

export function distToSegment(p: Point, v: Point, w: Point) {
  const l2 = (v.x - w.x)**2 + (v.y - w.y)**2;
  if (l2 === 0) return distance(p, v);
  let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  return distance(p, { x: v.x + t * (w.x - v.x), y: v.y + t * (w.y - v.y) });
}

export function isPointOnSegment(p: Point, a: Point, b: Point): boolean {
  return distToSegment(p, a, b) < 1.0;
}

function roundPoint(p: Point): Point {
  return { x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 };
}

export function normalizeLines(lines: Line[]): Line[] {
  const points: Point[] = [];
  lines.forEach(l => {
    points.push(roundPoint(l.p1));
    points.push(roundPoint(l.p2));
  });

  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const intersection = getIntersection(lines[i].p1, lines[i].p2, lines[j].p1, lines[j].p2);
      if (intersection) {
        points.push(roundPoint(intersection));
      }
    }
  }

  const uniquePoints: Point[] = [];
  const ptSet = new Set<string>();
  points.forEach(p => {
    const key = `${p.x},${p.y}`;
    if (!ptSet.has(key)) {
      ptSet.add(key);
      uniquePoints.push(p);
    }
  });

  const newLines: Line[] = [];
  let idCounter = 0;

  lines.forEach(line => {
    const ptsOnLine = uniquePoints.filter(p => isPointOnSegment(p, line.p1, line.p2));
    ptsOnLine.sort((a, b) => distance(line.p1, a) - distance(line.p1, b));

    for (let i = 0; i < ptsOnLine.length - 1; i++) {
      const p1 = ptsOnLine[i];
      const p2 = ptsOnLine[i+1];
      if (distance(p1, p2) > 0.1) {
        newLines.push({
          id: `${line.id}_${idCounter++}`,
          p1,
          p2,
          type: line.type,
          label: line.label,
          labelOffset: line.labelOffset
        });
      }
    }
  });

  const segmentMap = new Map<string, Line>();
  newLines.forEach(line => {
    const p1Str = `${Math.round(line.p1.x * 10) / 10},${Math.round(line.p1.y * 10) / 10}`;
    const p2Str = `${Math.round(line.p2.x * 10) / 10},${Math.round(line.p2.y * 10) / 10}`;
    if (p1Str === p2Str) return;
    const key = p1Str < p2Str ? `${p1Str}-${p2Str}` : `${p2Str}-${p1Str}`;
    // Last write wins. This intentionally allows both directions of line
    // type conversion: drawing solid over dashed turns the segment solid,
    // and drawing dashed over solid turns it dashed. (3D folding still
    // works regardless because Canvas3D auto-treats shared edges as
    // implicit hinges when no explicit dashed line is present.)
    segmentMap.set(key, line);
  });

  return Array.from(segmentMap.values());
}

export function isPointInPolygon(point: Point, polygon: Point[]) {
  let isInside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x, yi = polygon[i].y;
    const xj = polygon[j].x, yj = polygon[j].y;
    const intersect = ((yi > point.y) !== (yj > point.y))
        && (point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi);
    if (intersect) isInside = !isInside;
  }
  return isInside;
}

function polygonArea(points: Point[]) {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    area += points[i].x * points[j].y - points[j].x * points[i].y;
  }
  return Math.abs(area / 2);
}

export function findSmallestEnclosingPolygon(lines: Line[], clickPoint: Point): Point[] | null {
  const adj = new Map<string, Point[]>();
  const ptToStr = (p: Point) => `${Math.round(p.x)},${Math.round(p.y)}`;
  
  lines.forEach(l => {
    const s1 = ptToStr(l.p1);
    const s2 = ptToStr(l.p2);
    if (!adj.has(s1)) adj.set(s1, []);
    if (!adj.has(s2)) adj.set(s2, []);
    // Only add if not already present
    if (!adj.get(s1)!.find(p => ptToStr(p) === s2)) adj.get(s1)!.push(l.p2);
    if (!adj.get(s2)!.find(p => ptToStr(p) === s1)) adj.get(s2)!.push(l.p1);
  });

  const cycles: Point[][] = [];
  const visited = new Set<string>();
  const path: Point[] = [];
  
  function dfs(current: Point, start: Point, depth: number) {
    if (depth > 8) return;
    
    const curStr = ptToStr(current);
    path.push(current);
    visited.add(curStr);
    
    const neighbors = adj.get(curStr) || [];
    for (const n of neighbors) {
      const nStr = ptToStr(n);
      if (nStr === ptToStr(start) && depth >= 3) {
        cycles.push([...path]);
      } else if (!visited.has(nStr)) {
        dfs(n, start, depth + 1);
      }
    }
    
    path.pop();
    visited.delete(curStr);
  }
  
  for (const [nodeStr] of adj.entries()) {
    const [x, y] = nodeStr.split(',').map(Number);
    dfs({x, y}, {x, y}, 1);
  }
  
  const validCycles = cycles.filter(c => isPointInPolygon(clickPoint, c));
  if (validCycles.length === 0) return null;
  
  validCycles.sort((a, b) => polygonArea(a) - polygonArea(b));
  return validCycles[0];
}

export function findAllPolygons(lines: Line[]): Point[][] {
  const vertices: Point[] = [];
  const vMap = new Map<string, number>();
  const getV = (p: Point) => {
    const key = `${Math.round(p.x * 10) / 10},${Math.round(p.y * 10) / 10}`;
    if (!vMap.has(key)) {
      vMap.set(key, vertices.length);
      vertices.push(p);
    }
    return vMap.get(key)!;
  };

  const adj: number[][] = [];
  lines.forEach(l => {
    const u = getV(l.p1);
    const v = getV(l.p2);
    if (!adj[u]) adj[u] = [];
    if (!adj[v]) adj[v] = [];
    if (!adj[u].includes(v)) adj[u].push(v);
    if (!adj[v].includes(u)) adj[v].push(u);
  });

  const edges = new Map<string, number>();
  for (let u = 0; u < vertices.length; u++) {
    if (!adj[u]) continue;
    const neighbors = adj[u];
    neighbors.sort((a, b) => {
      const angleA = Math.atan2(vertices[a].y - vertices[u].y, vertices[a].x - vertices[u].x);
      const angleB = Math.atan2(vertices[b].y - vertices[u].y, vertices[b].x - vertices[u].x);
      return angleA - angleB;
    });
    for (let i = 0; i < neighbors.length; i++) {
      const v = neighbors[i];
      const nextV = neighbors[(i + 1) % neighbors.length];
      edges.set(`${u},${v}`, nextV);
    }
  }

  const visitedEdges = new Set<string>();
  const polygons: Point[][] = [];

  for (let u = 0; u < vertices.length; u++) {
    if (!adj[u]) continue;
    for (const v of adj[u]) {
      const edgeKey = `${u},${v}`;
      if (visitedEdges.has(edgeKey)) continue;

      const cycle: number[] = [];
      let currU = u;
      let currV = v;
      let isOuter = false;

      while (!visitedEdges.has(`${currU},${currV}`)) {
        visitedEdges.add(`${currU},${currV}`);
        cycle.push(currU);
        const nextU = currV;
        const nextV = edges.get(`${currV},${currU}`)!;
        currU = nextU;
        currV = nextV;
        if (cycle.length > vertices.length) {
          isOuter = true; break;
        }
      }

      if (!isOuter && cycle.length >= 3) {
        const pts = cycle.map(idx => vertices[idx]);
        let area = 0;
        for (let i = 0; i < pts.length; i++) {
          const j = (i + 1) % pts.length;
          area += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
        }
        // In SVG/screen coordinates (Y-down), interior faces traced by the
        // half-edge "next CCW neighbor" algorithm have NEGATIVE shoelace area,
        // and the outer boundary (the only one we need to reject) has POSITIVE
        // area. Keep the negative ones and reverse their order so downstream
        // code sees a consistent CCW-in-screen winding.
        if (area < -0.1) {
          polygons.push(pts.slice().reverse());
        }
      }
    }
  }
  return polygons;
}
