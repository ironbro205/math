# 작업 이관 문서 (Claude Code 세션 핸드오프)

이 문서는 Claude Code CLI 세션에서 Windows 앱 세션으로 이관할 때 맥락을 전달하기 위한 것입니다. 다음 세션의 Claude는 이 문서를 먼저 읽고 작업을 이어서 진행하면 됩니다.

## 프로젝트 개요

- **프로젝트 경로**: `C:\Users\alfrj\math`
- **스택**: Vite + React 19 + TypeScript + Three.js + Zustand + Tailwind CSS
- **목적**: 초등학교 6학년을 위한 각기둥 전개도 교육 도구
- **대상 사용자**: 교사 (TeacherDesk 사용자, Korean ed-tech context)
- **개발 서버**: `npm run dev` → http://localhost:3000/

## 구현된 기능 요약

### 사이드바 (src/components/Sidebar.tsx)
- 두 카테고리: **예시 보기** (완성 전개도 레퍼런스) + **각기둥 그리기** (학생용 시드)
- 각 카테고리 하위: 삼각/사각/오각/육각기둥

### 전개도 생성 (src/utils/templates.ts)
- `generatePrismNet(N)`: 완성된 전개도 (예시 보기용)
- `generatePrismStarter(N)`: 학생용 시드 — 밑면만 미리 제공하고 나머지는 학생이 그림
  - **사각기둥**: 밑면 1개만 (다양한 사각형 유형)
  - **삼각기둥**: 위·아래 밑면 2개 (다양한 삼각형 유형)
  - **오각/육각기둥**: 위·아래 밑면 2개 (정다각형)
- 각 밑면의 **모든 변**에 길이 라벨 표시 (단위 cm, 1모눈 = 1cm)
- 모든 길이는 `formatLength()`로 포맷 (정수는 "Xcm", 무리수는 "X.Xcm")
- 라벨은 다각형 외부로 배치 (`labelOffset` 필드 사용)
- "기준 변" (edge 0)은 점선으로 표시 (접는 선 힌트)

### 삼각형 템플릿 (정삼각형 외 다양한 유형, 둔각 제외)
- 3-4-5 직각삼각형 (4가지 방향)
- 6-5-5 이등변예각삼각형
- 정삼각형 (변 3·4·5 중 랜덤, 30% 확률)

### 사각형 템플릿 (다양한 유형)
- 정사각형 (변 2-5 랜덤)
- 직사각형 (가로·세로 다른 값)
- 평행사변형 (4-5-4-5)
- 마름모 (5-5-5-5)
- 직각사다리꼴 (6-5-2-3, 모든 변 다름)
- 등변사다리꼴 (8-5-2-5)

### 캔버스 렌더링 (src/components/Canvas2D.tsx)
- 좌측 상단 고정 뱃지: "모눈 1칸 = 1cm"
- 모눈 선 진하기: `rgba(0,0,0,0.18)`
- 변 길이 라벨: 빨간색, `labelOffset`으로 외부 배치

### 3D 폴딩 (src/components/Canvas3D.tsx)
- `buildFoldForest`: 연결 컴포넌트별로 트리 여러 개 반환 (끊긴 면도 보존)
- **암묵적 힌지**: 점선이 없어도 인접한 두 면이 모서리를 공유하면 자동으로 힌지로 인식
- `FoldNodeComponent`: 각 자식을 힌지 중심 기준으로 회전

### 선 타입 변환 (src/utils/geometry.ts)
- `normalizeLines`에서 "last write wins" — 점선↔실선 양방향 변환 가능
- 실선이 점선 위에 그어지면 점선이 실선으로 바뀜
- 점선이 실선 위에 그어지면 실선이 점선으로 바뀜

### 사용자 선호 (메모리 기반)
- 사용자는 TeacherDesk를 사용하는 교육자로 추정됨 (Korean ed-tech, RenubeTeachStream)
- 한국어로 응답
- 상세 설명 + 구조화된 답변 선호

---

## ⚠️ 진행 중인 작업: 접는 모서리 정확도 개선

### 문제
현재 `buildFoldForest`의 `maxAngle` 계산은 **정다각형 프리즘** 기준입니다:

```ts
const N = Math.max(3, faces.length - 2);
const sideToSideAngle = 360 / N;  // 정다각형의 모든 내각이 동일하다는 가정
const maxAngleDegrees = isSideToSide ? sideToSideAngle : 90;
```

이 공식은 **정삼각형·정사각형·정오각형·정육각형 밑면**에는 맞지만, **비정형 밑면** (직각사다리꼴 6-5-2-3, 6-5-5 이등변삼각형, 3-4-5 직각삼각형 등)에서는 **접을 때 모서리가 맞닿지 않는 오류**가 발생합니다.

### 해결 방향
각 힌지별로 **밑면 다각형의 실제 내각**을 기반으로 접힘 각도를 계산해야 합니다.

**원리**:
- 두 인접한 옆면 직사각형이 공유하는 세로 모서리는 접으면 **밑면 다각형의 한 꼭짓점**에 해당합니다
- 그 꼭짓점에서의 **내각(interior angle)**이 접힌 후의 이면각(dihedral angle)과 같습니다
- 접힘 회전 각도 = `180° - interior_angle` (평평한 상태에서 최종 상태까지)
- 정다각형에서는 내각이 모두 같아서 `360/N`과 일치함 (검증 완료)
- 비정형에서는 힌지마다 달라져야 함

### 필요한 구현 단계

#### 1. 밑면 다각형 식별 (`findBaseFaces`)
- 3·5·6-gon 프리즘: 꼭짓점 수가 4가 아닌 면이 밑면
- 4-gon 프리즘: 직사각형이 아닌 4-gon이 밑면 (내각 중 90°가 아닌 것이 있으면 비정형)
- 모두 직사각형인 경우(정사각형/직사각형 밑면): 기존 공식 그대로 사용

```ts
function isRectangle(verts: Point[]): boolean {
  if (verts.length !== 4) return false;
  const TOL_DEG = 0.5;
  for (let i = 0; i < 4; i++) {
    const a = verts[(i - 1 + 4) % 4];
    const b = verts[i];
    const c = verts[(i + 1) % 4];
    const v1 = { x: a.x - b.x, y: a.y - b.y };
    const v2 = { x: c.x - b.x, y: c.y - b.y };
    const dot = v1.x * v2.x + v1.y * v2.y;
    const l1 = Math.hypot(v1.x, v1.y);
    const l2 = Math.hypot(v2.x, v2.y);
    if (l1 < 1 || l2 < 1) return false;
    const angleDeg = Math.acos(Math.max(-1, Math.min(1, dot / (l1 * l2)))) * 180 / Math.PI;
    if (Math.abs(angleDeg - 90) > TOL_DEG) return false;
  }
  return true;
}

function findBaseFaces(faces: Face[]): Face[] {
  const nonQuad = faces.filter(f => f.points.length !== 4);
  if (nonQuad.length > 0) return nonQuad;
  const irregular = faces.filter(f => !isRectangle(f.points));
  if (irregular.length > 0) return irregular;
  return []; // 모두 직사각형 — 기존 공식 사용
}
```

#### 2. 힌지의 끝점이 밑면의 어느 꼭짓점에 해당하는지 찾기
인접한 옆면 직사각형이 공유하는 모서리의 **양 끝점** 중 하나가 밑면 다각형의 꼭짓점과 일치합니다 (톨러런스 내).

```ts
function interiorAngleAtVertex(prev: Point, v: Point, next: Point): number {
  const a = { x: prev.x - v.x, y: prev.y - v.y };
  const b = { x: next.x - v.x, y: next.y - v.y };
  const la = Math.hypot(a.x, a.y);
  const lb = Math.hypot(b.x, b.y);
  if (la < 1 || lb < 1) return Math.PI / 2;
  const cos = (a.x * b.x + a.y * b.y) / (la * lb);
  return Math.acos(Math.max(-1, Math.min(1, cos)));
}

function findFoldAngleAtHinge(
  hingeP1: Point,
  hingeP2: Point,
  baseFaces: Face[]
): number | null {
  const TOL = 3; // px
  for (const base of baseFaces) {
    const n = base.points.length;
    for (let i = 0; i < n; i++) {
      const v = base.points[i];
      const matchesP1 = Math.hypot(hingeP1.x - v.x, hingeP1.y - v.y) < TOL;
      const matchesP2 = Math.hypot(hingeP2.x - v.x, hingeP2.y - v.y) < TOL;
      if (matchesP1 || matchesP2) {
        const prev = base.points[(i - 1 + n) % n];
        const next = base.points[(i + 1) % n];
        return interiorAngleAtVertex(prev, v, next);
      }
    }
  }
  return null;
}
```

#### 3. `buildFoldForest`의 `buildNode`에서 적용
```ts
// 상위 스코프에서 한 번만 계산
const baseFaces = findBaseFaces(faces);
const fallbackN = Math.max(3, faces.length - 2);
const fallbackSideToSide = (360 / fallbackN) * (Math.PI / 180);

// buildNode 내부:
const isSideToSide =
  face.points.length === 4 && neighbor.face.points.length === 4;

let maxAngle: number;
if (isSideToSide) {
  const interiorRad = findFoldAngleAtHinge(
    neighbor.hinge.p1,
    neighbor.hinge.p2,
    baseFaces
  );
  maxAngle = interiorRad !== null
    ? Math.PI - interiorRad
    : fallbackSideToSide;
} else {
  maxAngle = Math.PI / 2;  // rect ↔ base는 항상 90°
}
```

### 검증 기대값

| 밑면 | 꼭짓점 | 내각 | maxAngle (fold) |
|---|---|---|---|
| 직각사다리꼴 6-5-2-3 | (0,0) | 90° | 90° |
| 직각사다리꼴 6-5-2-3 | (6,0) | 약 36.87° | 약 143.13° |
| 직각사다리꼴 6-5-2-3 | (2,-3) | 약 143.13° | 약 36.87° |
| 직각사다리꼴 6-5-2-3 | (0,-3) | 90° | 90° |
| 합 | - | 360° | - |
| 3-4-5 직각삼각형 | 직각 꼭짓점 | 90° | 90° |
| 3-4-5 직각삼각형 | 36.87° 꼭짓점 | 약 36.87° | 약 143.13° |
| 3-4-5 직각삼각형 | 53.13° 꼭짓점 | 약 53.13° | 약 126.87° |

### 파일별 변경 위치

수정할 파일: **`src/components/Canvas3D.tsx`** (이 파일만)

1. 최상단 helper 함수 추가 (`isRectangle`, `findBaseFaces`, `interiorAngleAtVertex`, `findFoldAngleAtHinge`)
2. `buildFoldForest` 내부에서:
   - 루프 시작 전 `baseFaces` 계산
   - `buildNode` 안의 `maxAngle` 계산 로직 교체

### 테스트 시나리오

1. **예시 보기 → 삼각/사각/오각/육각기둥**: 이전과 동일하게 정상 폴딩되어야 함 (회귀 없음)
2. **각기둥 그리기 → 사각기둥 (직각사다리꼴)**: 옆면 4개를 그려 폴딩하면 실제 직각사다리꼴 프리즘이 형성되어야 함 (모서리가 벌어지지 않음)
3. **각기둥 그리기 → 삼각기둥 (3-4-5 직각)**: 옆면 3개를 그려 폴딩하면 3-4-5 프리즘이 형성되어야 함
4. **각기둥 그리기 → 삼각기둥 (정삼각형)**: 이전과 동일 (모든 내각 60°)

### 주의사항

- `findFoldAngleAtHinge`에서 톨러런스는 **픽셀 단위** (2~3 px 권장). 밑면 꼭짓점과 힌지 끝점이 정확히 일치하지 않을 수 있음 (좌표 반올림 때문에).
- 비정형 밑면일 때도 **rect ↔ base 폴드는 항상 90°** (밑면은 옆면에 수직). 이건 바꾸지 말 것.
- `Canvas3D.tsx`의 기존 `findBaseFaces` 함수가 없는지 먼저 확인 (이름 충돌 방지).
- 구현 후 **`npm run lint`**로 타입 체크 필수.

---

## 디렉토리 구조

```
src/
├── App.tsx
├── components/
│   ├── Canvas2D.tsx          ← 변 길이 라벨 + 1cm 뱃지
│   ├── Canvas3D.tsx          ← ★ 이 작업에서 수정
│   ├── CanvasArea.tsx
│   ├── FloatingToolbar.tsx   ← 실선·점선·색채우기·지우개·전체삭제·3D 변환
│   ├── Header.tsx
│   ├── MobileBottomBar.tsx
│   ├── RightToolbar.tsx
│   └── Sidebar.tsx           ← 예시 보기 + 각기둥 그리기
├── constants.ts              ← CATEGORIES
├── index.css
├── main.tsx
├── store.ts                  ← Line 타입에 label, labelOffset
├── types.ts
└── utils/
    ├── geometry.ts           ← normalizeLines, findAllPolygons
    └── templates.ts          ← generatePrismNet, generatePrismStarter
```

---

## Git 상태

이 프로젝트는 GitHub `ironbro205/math`에서 클론되었고, 로컬에서만 작업 중입니다. 커밋은 요청 없이 진행하지 말 것.

`git status`로 변경 사항 확인:
- 수정됨: `src/store.ts`, `src/constants.ts`, `src/utils/templates.ts`, `src/utils/geometry.ts`, `src/components/Sidebar.tsx`, `src/components/Canvas2D.tsx`, `src/components/Canvas3D.tsx`
- 추가: (없음)

---

## 실행 방법

```bash
cd C:\Users\alfrj\math
npm run dev       # 개발 서버 (포트 3000)
npm run lint      # TypeScript 타입 체크
npm run build     # 프로덕션 빌드
```

**주의**: 이 CLI 세션에서 `npm run dev`가 background ID `b0dycppnc`로 실행 중일 수 있습니다. 포트 3000 충돌이 나면 해당 프로세스를 먼저 종료하세요 (`netstat -ano | findstr :3000`으로 PID 확인).

---

## 응답 스타일 가이드 (사용자 선호)

- **한국어**로 답변
- 간결하면서도 구조화 (헤더·표·코드 블록 활용)
- 변경 전 설명 → 변경 후 결과 검증 포함
- 오버엔지니어링 금지 — 요청한 것만 구현
- 파일 수정 시에는 `npm run lint`로 타입 체크 반드시 수행
