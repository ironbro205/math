import { create } from 'zustand';
import { normalizeLines } from './utils/geometry';

export type Tool = 'select' | 'solid' | 'dashed' | 'fill' | 'erase';

export interface Point { x: number; y: number }
export interface Line {
  id: string;
  p1: Point;
  p2: Point;
  type: 'solid' | 'dashed';
  label?: string;
  /** Optional unit vector telling Canvas2D which side of the line to place
   *  the label on. Set by the starter templates so labels sit OUTSIDE the
   *  polygon they belong to. */
  labelOffset?: Point;
}
export interface Face { id: string; points: Point[]; color: string }

interface AppState {
  tool: Tool;
  setTool: (tool: Tool) => void;
  fillColor: string;
  setFillColor: (color: string) => void;
  lines: Line[];
  faces: Face[];
  history: { lines: Line[], faces: Face[] }[];
  zoom: number;
  pan: Point;
  is3D: boolean;
  foldProgress: number;
  
  addLine: (line: Line) => void;
  addFace: (face: Face) => void;
  removeLine: (id: string) => void;
  removeFace: (id: string) => void;
  clearAll: () => void;
  undo: () => void;
  setZoom: (zoom: number | ((z: number) => number)) => void;
  setPan: (pan: Point) => void;
  setIs3D: (is3D: boolean) => void;
  setFoldProgress: (progress: number) => void;
  saveHistory: () => void;
  loadTemplate: (lines: Line[]) => void;
}

export const useStore = create<AppState>((set, get) => ({
  tool: 'solid',
  setTool: (tool) => set({ tool }),
  fillColor: '#3b82f6',
  setFillColor: (fillColor) => set({ fillColor }),
  lines: [],
  faces: [],
  history: [],
  zoom: 1,
  pan: { x: 0, y: 0 },
  is3D: false,
  foldProgress: 0,

  addLine: (line) => set((state) => ({ lines: normalizeLines([...state.lines, line]) })),
  addFace: (face) => set((state) => ({ faces: [...state.faces, face] })),
  removeLine: (id) => set((state) => ({ lines: state.lines.filter(l => l.id !== id) })),
  removeFace: (id) => set((state) => ({ faces: state.faces.filter(f => f.id !== id) })),
  clearAll: () => {
    get().saveHistory();
    set({ lines: [], faces: [] });
  },
  undo: () => set((state) => {
    if (state.history.length === 0) return state;
    const newHistory = [...state.history];
    const previous = newHistory.pop()!;
    return { lines: previous.lines, faces: previous.faces, history: newHistory };
  }),
  setZoom: (zoom) => set((state) => ({ zoom: typeof zoom === 'function' ? zoom(state.zoom) : zoom })),
  setPan: (pan) => set({ pan }),
  setIs3D: (is3D) => set({ is3D }),
  setFoldProgress: (foldProgress) => set({ foldProgress }),
  saveHistory: () => set((state) => ({
    history: [...state.history, { lines: state.lines, faces: state.faces }]
  })),
  loadTemplate: (lines) => {
    get().saveHistory();
    // Use the actual canvas area size if available, otherwise fall back to viewport.
    // Template geometry is generated around (0,0), so we pan by the canvas center
    // to place it visually in the middle of the drawing area.
    const canvasEl = document.querySelector('main');
    const rect = canvasEl?.getBoundingClientRect();
    const centerX = rect ? rect.width / 2 : window.innerWidth / 2;
    const centerY = rect ? rect.height / 2 : window.innerHeight / 2;
    set({ lines: normalizeLines(lines), faces: [], foldProgress: 0, pan: { x: centerX, y: centerY }, zoom: 1 });
  },
}));
