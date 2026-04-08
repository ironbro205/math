import { Line, Point } from '../store';

function roundPoint(p: Point): Point {
  return { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 };
}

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
