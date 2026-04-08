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

function buildFoldTree(faces: Face[], lines: Line[]) {
  if (faces.length === 0) return null;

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

          // found a shared edge — now check if any dashed hinge lies on it
          const hinge = hinges.find(h => hingeCoversEdge(h, e1a, e1b));
          if (hinge) {
            sharedHinge = hinge;
            break outer;
          }
        }
      }

      if (sharedHinge) {
        adj.get(f1.id)!.push({ face: f2, hinge: sharedHinge });
        adj.get(f2.id)!.push({ face: f1, hinge: sharedHinge });
      }
    }
  }

  // Choose a rectangle face (4 vertices) as root if available — this keeps the base faces
  // hinged to a side face, which is the natural unfolding for a prism.
  const rootFace = faces.find(f => f.points.length === 4) || faces[0];
  const visited = new Set<string>([rootFace.id]);
  
  interface FoldNode {
    face: Face;
    children: { node: FoldNode, hinge: Line, maxAngle: number }[];
  }
  
  function buildNode(face: Face): FoldNode {
    const node: FoldNode = { face, children: [] };
    const neighbors = adj.get(face.id) || [];
    
    for (const neighbor of neighbors) {
      if (!visited.has(neighbor.face.id)) {
        visited.add(neighbor.face.id);
        
        const isSideToSide = face.points.length === 4 && neighbor.face.points.length === 4;
        const N = Math.max(3, faces.length - 2);
        const sideToSideAngle = 360 / N;
        const maxAngleDegrees = isSideToSide ? sideToSideAngle : 90;
        const maxAngle = maxAngleDegrees * (Math.PI / 180);

        node.children.push({
          node: buildNode(neighbor.face),
          hinge: neighbor.hinge,
          maxAngle
        });
      }
    }
    return node;
  }
  
  return buildNode(rootFace);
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

  const tree = useMemo(() => buildFoldTree(displayFaces, lines), [displayFaces, lines]);

  // Calculate center of the root face to center the camera
  const center = useMemo(() => {
    if (!tree) return [0, 0, 0];
    const pts = tree.face.points;
    const cx = pts.reduce((sum, p) => sum + p.x, 0) / pts.length;
    const cy = pts.reduce((sum, p) => sum - p.y, 0) / pts.length;
    return [-cx, -cy, 0];
  }, [tree]);

  return (
    <Canvas camera={{ position: [0, 0, 500], fov: 50 }}>
      <ambientLight intensity={0.5} />
      <directionalLight position={[10, 10, 10]} intensity={1} />
      <OrbitControls />
      <group scale={zoom}>
        <group position={center as any}>
          {tree ? <FoldNodeComponent node={tree} foldProgress={foldProgress / 100} /> : null}
        </group>
      </group>
    </Canvas>
  );
};
