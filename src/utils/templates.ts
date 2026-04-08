import { Line, Point } from '../store';

const GRID = 40; // 1 grid cell = 40 px = 1 cm

function roundPoint(p: Point): Point {
  return { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 };
}

function randInt(min: number, max: number): number {
  // inclusive on both ends
  return min + Math.floor(Math.random() * (max - min + 1));
}

// Format a length given in CELLS (1 cell = 1 cm) for display.
// Integer-friendly rounding so that Pythagorean triples like 3-4-5 show
// as exact whole-cm labels, while irrational sides fall back to a
// 1-decimal approximation.
function formatLength(cells: number): string {
  if (Math.abs(cells - Math.round(cells)) < 0.01) {
    return `${Math.round(cells)}cm`;
  }
  return `${cells.toFixed(1)}cm`;
}

function polygonCentroid(verts: Point[]): Point {
  let sx = 0, sy = 0;
  for (const v of verts) { sx += v.x; sy += v.y; }
  return { x: sx / verts.length, y: sy / verts.length };
}

// Unit vector perpendicular to (p1 -> p2), pointing AWAY from `centroid`.
// Used to position length labels OUTSIDE the polygon they belong to.
function computeOutwardDir(p1: Point, p2: Point, centroid: Point): Point {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len;
  let ny = dx / len;
  const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
  const toMid = { x: mid.x - centroid.x, y: mid.y - centroid.y };
  if (nx * toMid.x + ny * toMid.y < 0) {
    nx = -nx;
    ny = -ny;
  }
  return { x: nx, y: ny };
}

// Convert a closed polygon (vertex list) to Line[] tracing its edges.
// Each edge gets a length label (in cm) and an outward labelOffset.
// `attachedEdgeIndex` marks the edge that, in the eventual prism net,
// will be glued to a lateral rectangle — that edge is drawn DASHED to
// hint where the student should attach their next face.
function polygonToLabeledLines(
  verts: Point[],
  idPrefix: string,
  attachedEdgeIndex: number = 0
): Line[] {
  const out: Line[] = [];
  const centroid = polygonCentroid(verts);
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    const lengthCells = Math.hypot(b.x - a.x, b.y - a.y) / GRID;
    const outward = computeOutwardDir(a, b, centroid);
    const isAttached = i === attachedEdgeIndex;
    out.push({
      id: `${idPrefix}_e${i}`,
      p1: a,
      p2: b,
      type: isAttached ? 'dashed' : 'solid',
      label: formatLength(lengthCells),
      labelOffset: outward,
    });
  }
  return out;
}

// =====================================================================
// generatePrismNet — full reference net for "예시 보기"
// (unchanged from the original implementation)
// =====================================================================
export function generatePrismNet(N: number, W: number = 80, H: number = 160): Line[] {
  const lines: Line[] = [];
  let idCounter = 0;
  const getId = () => `template_${Date.now()}_${idCounter++}`;

  // Ensure startX and startY are multiples of 40 to align rectangles with the grid
  const startX = -Math.round((N * W) / 2 / 40) * 40;
  const startY = -Math.round(H / 2 / 40) * 40;

  // Side rectangles
  for (let i = 0; i < N; i++) {
    const x1 = startX + i * W;
    const x2 = startX + (i + 1) * W;
    const y1 = startY;
    const y2 = startY + H;

    const pTopLeft = roundPoint({x: x1, y: y1});
    const pTopRight = roundPoint({x: x2, y: y1});
    const pBottomLeft = roundPoint({x: x1, y: y2});
    const pBottomRight = roundPoint({x: x2, y: y2});

    lines.push({ id: getId(), p1: pTopLeft, p2: pTopRight, type: i === 0 ? 'dashed' : 'solid' });
    lines.push({ id: getId(), p1: pBottomLeft, p2: pBottomRight, type: i === 0 ? 'dashed' : 'solid' });

    if (i === 0) {
      lines.push({ id: getId(), p1: pTopLeft, p2: pBottomLeft, type: 'solid' });
    }
    if (i < N - 1) {
      lines.push({ id: getId(), p1: pTopRight, p2: pBottomRight, type: 'dashed' });
    } else {
      lines.push({ id: getId(), p1: pTopRight, p2: pBottomRight, type: 'solid' });
    }
  }

  // Helper to attach regular polygon bases
  const addPolygon = (p1: Point, p2: Point, sides: number) => {
    const angleStep = (Math.PI * 2) / sides;
    let currentAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    let currentPt = p2;

    for (let i = 0; i < sides - 2; i++) {
      currentAngle += angleStep;
      const nextPt = roundPoint({
        x: currentPt.x + W * Math.cos(currentAngle),
        y: currentPt.y + W * Math.sin(currentAngle)
      });
      lines.push({ id: getId(), p1: currentPt, p2: nextPt, type: 'solid' });
      currentPt = nextPt;
    }
    lines.push({ id: getId(), p1: currentPt, p2: p1, type: 'solid' });
  };

  // Top base attached to the first rectangle
  const base1P1 = roundPoint({x: startX + W, y: startY});
  const base1P2 = roundPoint({x: startX, y: startY});
  addPolygon(base1P1, base1P2, N);

  // Bottom base attached to the first rectangle
  const base2P1 = roundPoint({x: startX, y: startY + H});
  const base2P2 = roundPoint({x: startX + W, y: startY + H});
  addPolygon(base2P1, base2P2, N);

  return lines;
}

// =====================================================================
// Triangle templates for STARTER 삼각기둥
//
// Vertices are given in CELLS (1 cell = 1 cm) with the BASE on y = 0
// and the apex at y < 0 (above the base in screen coordinates). All
// templates are non-obtuse (right or acute) per the user requirement.
//
// Vertex order is [bottom-left, bottom-right, apex...] so that edge 0
// is always the horizontal base — that becomes the dashed attached
// edge that the student connects a lateral rectangle to.
// =====================================================================
type TriTemplate = { verts: Point[] };

const TRI_TEMPLATES: TriTemplate[] = [
  // 3-4-5 right triangle, four orientations
  { verts: [{x:0,y:0}, {x:3,y:0}, {x:0,y:-4}] }, // right angle at left, leg 4 vertical
  { verts: [{x:0,y:0}, {x:3,y:0}, {x:3,y:-4}] }, // right angle at right
  { verts: [{x:0,y:0}, {x:4,y:0}, {x:0,y:-3}] }, // right angle at left, leg 3 vertical
  { verts: [{x:0,y:0}, {x:4,y:0}, {x:4,y:-3}] }, // right angle at right
  // 6-5-5 isoceles acute (base 6, two legs 5, height 4)
  { verts: [{x:0,y:0}, {x:6,y:0}, {x:3,y:-4}] },
];

function pickTriangleTemplate(): TriTemplate {
  // 30% equilateral (random side 3..5), 70% from the integer-side list
  if (Math.random() < 0.3) {
    const side = randInt(3, 5);
    const h = side * Math.sqrt(3) / 2;
    return { verts: [
      { x: 0, y: 0 },
      { x: side, y: 0 },
      { x: side / 2, y: -h },
    ]};
  }
  return TRI_TEMPLATES[Math.floor(Math.random() * TRI_TEMPLATES.length)];
}

// =====================================================================
// Quadrilateral templates for STARTER 사각기둥
//
// Vertices in CELLS, bottom edge on y = 0, polygon body at y < 0.
// Vertex order is CW visually (top-left → top-right → ...) so edge 0
// is the bottom edge — the dashed attached edge.
// =====================================================================
type QuadMaker = () => Point[];

const QUAD_MAKERS: QuadMaker[] = [
  // 정사각형 — random side 2..5
  () => {
    const s = randInt(2, 5);
    return [{x:0,y:0}, {x:s,y:0}, {x:s,y:-s}, {x:0,y:-s}];
  },
  // 직사각형 — random a × b, a ≠ b
  () => {
    let a = randInt(2, 5);
    let b = randInt(2, 5);
    if (a === b) b = b === 5 ? 4 : b + 1;
    return [{x:0,y:0}, {x:a,y:0}, {x:a,y:-b}, {x:0,y:-b}];
  },
  // 평행사변형 — sides 4, 5, 4, 5 (slant uses 3-4-5 leg)
  () => [{x:0,y:0}, {x:4,y:0}, {x:7,y:-4}, {x:3,y:-4}],
  // 마름모 — sides 5, 5, 5, 5
  () => [{x:0,y:0}, {x:5,y:0}, {x:8,y:-4}, {x:3,y:-4}],
  // 직각사다리꼴 — sides 6, 5, 2, 3 (ALL DISTINCT ★)
  () => [{x:0,y:0}, {x:6,y:0}, {x:2,y:-3}, {x:0,y:-3}],
  // 등변사다리꼴 — sides 8, 5, 2, 5
  () => [{x:0,y:0}, {x:8,y:0}, {x:5,y:-4}, {x:3,y:-4}],
];

function pickQuadTemplate(): Point[] {
  return QUAD_MAKERS[Math.floor(Math.random() * QUAD_MAKERS.length)]();
}

// Translate a template (in cells) so that its bounding box is centered
// on the origin, snapping the shift to whole cells so all integer-coord
// vertices stay grid-aligned.
function centerCellsAtOrigin(verts: Point[]): Point[] {
  const xs = verts.map(v => v.x);
  const ys = verts.map(v => v.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const dx = -Math.round(cx);
  const dy = -Math.round(cy);
  return verts.map(v => ({ x: v.x + dx, y: v.y + dy }));
}

// =====================================================================
// generatePrismStarter — student's seed for the "각기둥 그리기" flow
// =====================================================================
export function generatePrismStarter(N: number): Line[] {
  const idStamp = Date.now();
  let counter = 0;
  const nextId = () => `starter_${idStamp}_${counter++}`;

  // ---------------- 사각기둥: one varied quadrilateral base ----------------
  if (N === 4) {
    const tmplCells = pickQuadTemplate();
    const centeredCells = centerCellsAtOrigin(tmplCells);
    const verts: Point[] = centeredCells.map(v => ({
      x: v.x * GRID,
      y: v.y * GRID,
    }));
    return polygonToLabeledLines(verts, nextId(), 0);
  }

  // ---------------- 삼각/오각/육각: two bases ----------------
  // Random gap (= prism height) snapped to grid so the student can count
  // cells for the lateral rectangles.
  const gapCells = randInt(2, 5);
  const gap = gapCells * GRID;
  const yTop = -Math.round((gap / 2) / GRID) * GRID;
  const yBot = yTop + gap;

  // ---------------- 삼각기둥 (varied triangle types) ----------------
  if (N === 3) {
    const tmpl = pickTriangleTemplate();
    // Center the template horizontally on x=0 (snap to whole cells).
    const xs = tmpl.verts.map(v => v.x);
    const cxCells = (Math.min(...xs) + Math.max(...xs)) / 2;
    const dxCells = -Math.round(cxCells);

    const topVerts: Point[] = tmpl.verts.map(v => ({
      x: (v.x + dxCells) * GRID,
      y: v.y * GRID + yTop, // v.y <= 0 so apex sits ABOVE yTop
    }));
    // Bottom base: mirror y so the apex sits BELOW yBot.
    const botVerts: Point[] = tmpl.verts.map(v => ({
      x: (v.x + dxCells) * GRID,
      y: -v.y * GRID + yBot,
    }));

    return [
      ...polygonToLabeledLines(topVerts, nextId(), 0),
      ...polygonToLabeledLines(botVerts, nextId(), 0),
    ];
  }

  // ---------------- 오각/육각기둥 (regular polygon, varied size) ----------------
  // Same as before — random side length 2..5, two attached bases,
  // labeled on every edge.
  const sideCells = randInt(2, 5);
  const sideLen = sideCells * GRID;
  const xL = -Math.round((sideLen / 2) / GRID) * GRID;
  const xR = xL + sideLen;

  // Top base — first edge goes RIGHT-TO-LEFT along y = yTop so the
  // polygon expands UPWARD.
  const topVerts = buildRegularPolygon(
    { x: xR, y: yTop },
    { x: xL, y: yTop },
    N,
    sideLen
  );
  // Bottom base — first edge goes LEFT-TO-RIGHT along y = yBot so the
  // polygon expands DOWNWARD.
  const botVerts = buildRegularPolygon(
    { x: xL, y: yBot },
    { x: xR, y: yBot },
    N,
    sideLen
  );

  return [
    ...polygonToLabeledLines(topVerts, nextId(), 0),
    ...polygonToLabeledLines(botVerts, nextId(), 0),
  ];
}

// Build the full vertex list of a regular n-gon, starting from the
// directed edge p1 → p2 and expanding "outward" (the polygon is on the
// left of the directed edge in math coords, which is the side opposite
// the rotation direction in screen coords).
function buildRegularPolygon(p1: Point, p2: Point, sides: number, sideLength: number): Point[] {
  const angleStep = (Math.PI * 2) / sides;
  let currentAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
  let currentPt = p2;
  const verts: Point[] = [p1, p2];
  for (let i = 0; i < sides - 2; i++) {
    currentAngle += angleStep;
    const nextPt = roundPoint({
      x: currentPt.x + sideLength * Math.cos(currentAngle),
      y: currentPt.y + sideLength * Math.sin(currentAngle)
    });
    verts.push(nextPt);
    currentPt = nextPt;
  }
  return verts;
}
