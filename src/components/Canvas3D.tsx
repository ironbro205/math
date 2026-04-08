import React, { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { useStore, Face, Line, Point } from '../store';
import { findAllPolygons, isPointInPolygon, distToSegment, distance } from '../utils/geometry';

// Check whether a dashed line lies (even partially) on the edge (a -> b) of a polygon.
// We require the two endpoints of the dashed line to both lie ON the infinite segment (a,b)
// within a small tolerance — this covers cases where the hinge is a sub-segment of the
// polygon edge, or exactly equals it.
function hingeCoversEdge(hinge: Line, a: Point, b: Point): boolean {
  const TOL = 2; // px tolerance
  // Both hinge endpoints must lie on the polygon edge segment
  if (distToSegment(hinge.p1, a, b) > TOL) return false;
  if (distToSegment(hinge.p2, a, b) > TOL) return false;
  // And the hinge must have non-zero length
  if (distance(hinge.p1, hinge.p2) < 1) return false;
  // And the edge (a,b) must be colinear with the hinge (i.e. both polygon endpoints lie on the hinge line)
  // We test this by checking that a and b are on the INFINITE line through the hinge.
  // Equivalently: distance from a and b to the hinge segment (extended) is small.
  // Using cross-product based distance to the infinite line:
  const hx = hinge.p2.x - hinge.p1.x;
  const hy = hinge.p2.y - hinge.p1.y;
  const hlen = Math.hypot(hx, hy);
  if (hlen < 0.001) return false;
  const distAToLine = Math.abs((a.x - hinge.p1.x) * hy - (a.y - hinge.p1.y) * hx) / hlen;
  const distBToLine = Math.abs((b.x - hinge.p1.x) * hy - (b.y - hinge.p1.y) * hx) / hlen;
  if (distAToLine > TOL || distBToLine > TOL) return false;
  return true;
}

interface FoldNode {
  face: Face;
  children: { node: FoldNode, hinge: Line, maxAngle: number }[];
}

// A quadrilateral face is a rectangle only if all four interior angles are 90°.
// Used to distinguish "lateral rectangle" from "irregular base" in 4-gon prisms.
function isRectangle(verts: Point[]): boolean {
  if (verts.length !== 4) return false;
  const TOL_DEG = 0.5;
  for (let i = 0; i < 4; i++) {
    const a = verts[(i - 1 + 4) % 4];
    const b = verts[i];
    const c = verts[(i + 1) % 4];
    const v1x = a.x - b.x, v1y = a.y - b.y;
    const v2x = c.x - b.x, v2y = c.y - b.y;
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    if (l1 < 1 || l2 < 1) return false;
    const cos = (v1x * v2x + v1y * v2y) / (l1 * l2);
    const angle = Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
    if (Math.abs(angle - 90) > TOL_DEG) return false;
  }
  return true;
}

// Pick out the "base" polygons — the faces whose shape determines the
// prism cross-section. Interior angles of the base at each vertex give
// the exact dihedral angle for the adjacent lateral rectangles.
//
// For N=3/5/6-gon prisms, bases are the faces with N != 4 vertices.
// For 4-gon prisms, bases are the NON-rectangular 4-gons (trapezoids,
// parallelograms, rhombi, etc.). If every face is a rectangle (square
// or rectangle base), we return [] so callers fall back to the old
// 360/N formula (which is correct for rectangle-based prisms anyway).
function findBaseFaces(faces: Face[]): Face[] {
  const nonQuad = faces.filter(f => f.points.length !== 4);
  if (nonQuad.length > 0) return nonQuad;
  const irregular = faces.filter(f => !isRectangle(f.points));
  if (irregular.length > 0) return irregular;
  return [];
}

// Interior angle at vertex `v` between edges v→prev and v→next.
function interiorAngleAtVertex(prev: Point, v: Point, next: Point): number {
  const ax = prev.x - v.x, ay = prev.y - v.y;
  const bx = next.x - v.x, by = next.y - v.y;
  const la = Math.hypot(ax, ay);
  const lb = Math.hypot(bx, by);
  if (la < 1 || lb < 1) return Math.PI / 2;
  const cos = (ax * bx + ay * by) / (la * lb);
  return Math.acos(Math.max(-1, Math.min(1, cos)));
}

// For a hinge line whose endpoints should land on a base polygon
// vertex when folded, find the matching base vertex and return the
// interior angle at that vertex. Returns null if no match is found.
//
// This only catches the FIRST hinge adjacent to the base (where the
// endpoint is literally a base vertex in the flat net). Deeper hinges
// need the width-based matcher below.
function findBaseInteriorAngleForHinge(
  hingeP1: Point,
  hingeP2: Point,
  baseFaces: Face[]
): number | null {
  const TOL = 3; // px — covers rounding in normalizeLines
  const candidates = [hingeP1, hingeP2];
  for (const base of baseFaces) {
    const n = base.points.length;
    for (let i = 0; i < n; i++) {
      const v = base.points[i];
      for (const ep of candidates) {
        if (Math.hypot(ep.x - v.x, ep.y - v.y) < TOL) {
          const prev = base.points[(i - 1 + n) % n];
          const next = base.points[(i + 1) % n];
          return interiorAngleAtVertex(prev, v, next);
        }
      }
    }
  }
  return null;
}

// Width of a lateral face measured PERPENDICULAR to the given hinge.
// For a rectangular lateral face, this is the horizontal edge length
// (= the base polygon edge this rectangle "represents"). Returns 0 if
// no perpendicular edge is found.
function faceWidthPerpendicularToHinge(face: Face, hinge: Line): number {
  const hdx = hinge.p2.x - hinge.p1.x;
  const hdy = hinge.p2.y - hinge.p1.y;
  const hlen = Math.hypot(hdx, hdy);
  if (hlen < 0.001) return 0;
  const hnx = hdx / hlen;
  const hny = hdy / hlen;

  // Look for an edge whose direction dotted with the hinge unit vector
  // is near 0 (perpendicular within ~8°). For a rectangle there are two
  // such edges (top and bottom) of equal length — either one gives the
  // correct width.
  for (let i = 0; i < face.points.length; i++) {
    const a = face.points[i];
    const b = face.points[(i + 1) % face.points.length];
    const edx = b.x - a.x;
    const edy = b.y - a.y;
    const elen = Math.hypot(edx, edy);
    if (elen < 0.001) continue;
    const dotAbs = Math.abs(edx * hnx + edy * hny) / elen;
    if (dotAbs < 0.15) return elen;
  }
  return 0;
}

// Walk a base polygon looking for a vertex whose two incident edges
// have lengths matching the given pair (in either order). Returns the
// interior angle at that vertex, or null if no match.
//
// For a scalene base (3-4-5 right triangle, 6-5-2-3 right trapezoid)
// every vertex has a unique (incoming, outgoing) length pair so the
// match is unambiguous. For isoceles shapes (6-5-5) multiple vertices
// may match but they all share the same interior angle by symmetry.
function findInteriorAngleByEdgeLengths(
  base: Face,
  lenA: number,
  lenB: number
): number | null {
  const TOL = 5; // px — rectangles are drawn snapped to the 40-px grid
  const verts = base.points;
  const n = verts.length;
  for (let i = 0; i < n; i++) {
    const prev = verts[(i - 1 + n) % n];
    const v = verts[i];
    const next = verts[(i + 1) % n];
    const incoming = Math.hypot(v.x - prev.x, v.y - prev.y);
    const outgoing = Math.hypot(next.x - v.x, next.y - v.y);
    const matches =
      (Math.abs(incoming - lenA) < TOL && Math.abs(outgoing - lenB) < TOL) ||
      (Math.abs(incoming - lenB) < TOL && Math.abs(outgoing - lenA) < TOL);
    if (matches) {
      return interiorAngleAtVertex(prev, v, next);
    }
  }
  return null;
}

// Build a FOREST (one tree per connected component) of faces hinged by
// dashed lines. Faces that are not connected to any other face still
// appear as a single-node tree so they remain visible in 3D — otherwise
// students would see lateral rectangles vanish whenever they forget to
// draw a dashed hinge between adjacent rectangles.
function buildFoldForest(faces: Face[], lines: Line[]): FoldNode[] {
  if (faces.length === 0) return [];

  const hinges = lines.filter(l => l.type === 'dashed');
  const adj = new Map<string, { face: Face, hinge: Line }[]>();
  faces.forEach(f => adj.set(f.id, []));

  // For each pair of faces, iterate through edges of f1 and check if they match any edge of f2
  // AND are covered by a dashed hinge line.
  for (let i = 0; i < faces.length; i++) {
    for (let j = i + 1; j < faces.length; j++) {
      const f1 = faces[i];
      const f2 = faces[j];

      let sharedHinge: Line | null = null;

      // iterate edges of f1
      outer: for (let a = 0; a < f1.points.length; a++) {
        const e1a = f1.points[a];
        const e1b = f1.points[(a + 1) % f1.points.length];

        // iterate edges of f2
        for (let b = 0; b < f2.points.length; b++) {
          const e2a = f2.points[b];
          const e2b = f2.points[(b + 1) % f2.points.length];

          // check if edges are the same (either orientation)
          const same =
            (distance(e1a, e2a) < 2 && distance(e1b, e2b) < 2) ||
            (distance(e1a, e2b) < 2 && distance(e1b, e2a) < 2);

          if (!same) continue;

          // Found a shared edge. Prefer an explicit dashed hinge if one
          // exists; otherwise treat the shared edge ITSELF as an implicit
          // hinge so the student doesn't have to manually mark every fold
          // line. Without this, students often forget to draw dashed
          // lines between adjacent lateral rectangles, and those faces
          // become disconnected from the fold tree.
          const explicit = hinges.find(h => hingeCoversEdge(h, e1a, e1b));
          sharedHinge = explicit ?? {
            id: `implicit_${f1.id}_${f2.id}`,
            p1: e1a,
            p2: e1b,
            type: 'dashed',
          };
          break outer;
        }
      }

      if (sharedHinge) {
        adj.get(f1.id)!.push({ face: f2, hinge: sharedHinge });
        adj.get(f2.id)!.push({ face: f1, hinge: sharedHinge });
      }
    }
  }

  const visited = new Set<string>();

  // Sort so 4-gons (lateral rectangles) come first — they make better roots
  // for the natural unfolding of a prism.
  const sortedFaces = [...faces].sort((a, b) => {
    const aIsRect = a.points.length === 4 ? 0 : 1;
    const bIsRect = b.points.length === 4 ? 0 : 1;
    return aIsRect - bIsRect;
  });

  // Precompute the base polygon(s) and the fallback rect-to-rect angle
  // (used only when there are no detectable base faces — e.g. cuboid).
  const baseFaces = findBaseFaces(faces);
  const fallbackN = Math.max(3, faces.length - 2);
  const fallbackRectRectAngle = (360 / fallbackN) * (Math.PI / 180);

  function buildNode(face: Face): FoldNode {
    const node: FoldNode = { face, children: [] };
    const neighbors = adj.get(face.id) || [];

    for (const neighbor of neighbors) {
      if (!visited.has(neighbor.face.id)) {
        visited.add(neighbor.face.id);

        // rect ↔ base: always 90° (the base face is perpendicular to the
        // lateral rectangle in the final prism).
        // rect ↔ rect: look up the base polygon's interior angle at the
        // vertex corresponding to this hinge's endpoint. For regular
        // prisms (every interior angle equal) this matches 360/N exactly;
        // for irregular bases (e.g. 3-4-5 right triangle, 6-5-2-3 right
        // trapezoid) the angle is per-hinge and makes the folded prism
        // close cleanly with no gaps.
        const isSideToSide =
          face.points.length === 4 && neighbor.face.points.length === 4;

        let maxAngle: number;
        if (isSideToSide) {
          let interior: number | null = null;

          // Primary: match by the two rectangles' perpendicular widths.
          // This works for EVERY hinge in a row of lateral rectangles,
          // including interior hinges whose endpoints are not literally
          // base-polygon vertices in the flat net.
          const widthA = faceWidthPerpendicularToHinge(face, neighbor.hinge);
          const widthB = faceWidthPerpendicularToHinge(neighbor.face, neighbor.hinge);
          if (widthA > 0 && widthB > 0) {
            for (const base of baseFaces) {
              const found = findInteriorAngleByEdgeLengths(base, widthA, widthB);
              if (found !== null) {
                interior = found;
                break;
              }
            }
          }

          // Fallback 1: hinge endpoints coinciding directly with a base
          // vertex (covers the very first hinge adjacent to the base).
          if (interior === null) {
            interior = findBaseInteriorAngleForHinge(
              neighbor.hinge.p1,
              neighbor.hinge.p2,
              baseFaces
            );
          }

          maxAngle = interior !== null
            ? Math.PI - interior
            : fallbackRectRectAngle;
        } else {
          maxAngle = Math.PI / 2;
        }

        node.children.push({
          node: buildNode(neighbor.face),
          hinge: neighbor.hinge,
          maxAngle
        });
      }
    }
    return node;
  }

  const forest: FoldNode[] = [];
  for (const face of sortedFaces) {
    if (visited.has(face.id)) continue;
    visited.add(face.id);
    forest.push(buildNode(face));
  }
  return forest;
}

const FaceGeometry: React.FC<{ face: Face }> = ({ face }) => {
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    if (face.points.length > 0) {
      s.moveTo(face.points[0].x, -face.points[0].y); // Invert Y for 3D
      for (let i = 1; i < face.points.length; i++) {
        s.lineTo(face.points[i].x, -face.points[i].y);
      }
    }
    return s;
  }, [face]);

  return (
    <mesh>
      <shapeGeometry args={[shape]} />
      <meshStandardMaterial color={face.color || '#ffffff'} side={THREE.DoubleSide} transparent opacity={0.8} />
      <lineSegments>
        <edgesGeometry args={[new THREE.ShapeGeometry(shape)]} />
        <lineBasicMaterial color="black" />
      </lineSegments>
    </mesh>
  );
};

const FoldNodeComponent: React.FC<{ node: any, foldProgress: number }> = ({ node, foldProgress }) => {
  return (
    <group>
      <FaceGeometry face={node.face} />
      {node.children.map((child: any, i: number) => {
        const hinge = child.hinge;
        const cx = (hinge.p1.x + hinge.p2.x) / 2;
        const cy = -(hinge.p1.y + hinge.p2.y) / 2; // Invert Y
        
        const dx = hinge.p2.x - hinge.p1.x;
        const dy = -(hinge.p2.y - hinge.p1.y); // Invert Y
        const length = Math.hypot(dx, dy);
        
        const axis = new THREE.Vector3(dx / length, dy / length, 0);
        
        const childPts = child.node.face.points;
        const childCx = childPts.reduce((sum: number, p: any) => sum + p.x, 0) / childPts.length;
        const childCy = childPts.reduce((sum: number, p: any) => sum - p.y, 0) / childPts.length;
        
        const toChildX = childCx - cx;
        const toChildY = childCy - cy;
        
        const crossZ = axis.x * toChildY - axis.y * toChildX;
        const sign = crossZ > 0 ? 1 : -1;
        
        const angle = foldProgress * child.maxAngle * sign;

        return (
          <group key={i} position={[cx, cy, 0]}>
            <group quaternion={new THREE.Quaternion().setFromAxisAngle(axis, angle)}>
              <group position={[-cx, -cy, 0]}>
                <FoldNodeComponent node={child.node} foldProgress={foldProgress} />
              </group>
            </group>
          </group>
        );
      })}
    </group>
  );
};

export const Canvas3D: React.FC = () => {
  const { faces, lines, foldProgress, zoom } = useStore();

  const displayFaces = useMemo(() => {
    const polys = findAllPolygons(lines);
    return polys.map((poly, i) => {
      const cx = poly.reduce((sum, p) => sum + p.x, 0) / poly.length;
      const cy = poly.reduce((sum, p) => sum + p.y, 0) / poly.length;

      const paintedFace = faces.find(f => isPointInPolygon({x: cx, y: cy}, f.points));

      return {
        id: `auto_${i}`,
        points: poly,
        color: paintedFace ? paintedFace.color : '#ffffff'
      };
    });
  }, [lines, faces]);

  const forest = useMemo(() => buildFoldForest(displayFaces, lines), [displayFaces, lines]);

  // Center the camera on the centroid of the largest tree's root face — this
  // is the rectangle that anchors the prism, so the prism stays centered while
  // it folds.
  const center = useMemo(() => {
    if (forest.length === 0) return [0, 0, 0];
    const pts = forest[0].face.points;
    const cx = pts.reduce((sum, p) => sum + p.x, 0) / pts.length;
    const cy = pts.reduce((sum, p) => sum - p.y, 0) / pts.length;
    return [-cx, -cy, 0];
  }, [forest]);

  return (
    <Canvas camera={{ position: [0, 0, 500], fov: 50 }}>
      <ambientLight intensity={0.5} />
      <directionalLight position={[10, 10, 10]} intensity={1} />
      <OrbitControls />
      <group scale={zoom}>
        <group position={center as any}>
          {forest.map((tree, i) => (
            <FoldNodeComponent key={i} node={tree} foldProgress={foldProgress / 100} />
          ))}
        </group>
      </group>
    </Canvas>
  );
};
