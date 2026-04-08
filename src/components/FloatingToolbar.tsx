import React from 'react';
import {
  MousePointer2,
  Minus,
  PaintBucket,
  Eraser,
  Trash2,
  Box
} from 'lucide-react';
import { useStore, Tool } from '../store';

export const FloatingToolbar: React.FC = () => {
  const { tool, setTool, clearAll, is3D, setIs3D } = useStore();

  const getToolClass = (t: Tool) => {
    return `shrink-0 p-1.5 sm:p-2 rounded-full transition-colors group relative ${
      tool === t ? 'bg-white/20 text-blue-400' : 'hover:bg-white/10 text-gray-400'
    }`;
  };

  const iconSize = 20;

  return (
    <div className="absolute bottom-14 lg:bottom-6 left-1/2 -translate-x-1/2 bg-[#2a2a40] text-white px-2 sm:px-4 lg:px-6 py-2 sm:py-2.5 rounded-full shadow-2xl border border-white/10 flex items-center gap-1 sm:gap-3 lg:gap-5 max-w-[calc(100vw-1rem)] z-20">
      <button onClick={() => setTool('select')} className={getToolClass('select')} aria-label="선택">
        <MousePointer2 size={iconSize} />
        <span className="hidden sm:block absolute -top-10 left-1/2 -translate-x-1/2 bg-black text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">선택</span>
      </button>
      <button onClick={() => setTool('solid')} className={getToolClass('solid')} aria-label="실선">
        <Minus size={iconSize} />
        <span className="hidden sm:block absolute -top-10 left-1/2 -translate-x-1/2 bg-black text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">실선 그리기</span>
      </button>
      <button onClick={() => setTool('dashed')} className={getToolClass('dashed')} aria-label="점선">
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="4 4">
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
        <span className="hidden sm:block absolute -top-10 left-1/2 -translate-x-1/2 bg-black text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">점선(접는선)</span>
      </button>
      <button onClick={() => setTool('fill')} className={getToolClass('fill')} aria-label="색 채우기">
        <PaintBucket size={iconSize} />
        <span className="hidden sm:block absolute -top-10 left-1/2 -translate-x-1/2 bg-black text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">색 채우기</span>
      </button>
      <button onClick={() => setTool('erase')} className={getToolClass('erase')} aria-label="지우개">
        <Eraser size={iconSize} />
        <span className="hidden sm:block absolute -top-10 left-1/2 -translate-x-1/2 bg-black text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">지우개</span>
      </button>
      <button onClick={clearAll} className="p-1.5 sm:p-2 hover:bg-white/10 rounded-full transition-colors text-gray-400 group relative" aria-label="전체 삭제">
        <Trash2 size={iconSize} />
        <span className="hidden sm:block absolute -top-10 left-1/2 -translate-x-1/2 bg-black text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">전체 삭제</span>
      </button>
      <div className="w-[1px] h-5 sm:h-6 bg-white/10" />
      <button
        onClick={() => setIs3D(!is3D)}
        className={`shrink-0 whitespace-nowrap flex items-center gap-1 sm:gap-1.5 lg:gap-2 px-2 sm:px-3 lg:px-4 py-1 lg:py-1.5 rounded-full transition-colors text-[10px] sm:text-[11px] lg:text-sm font-bold ${
          is3D ? 'bg-green-600 hover:bg-green-500' : 'bg-blue-600 hover:bg-blue-500'
        }`}
      >
        <Box className="w-3.5 h-3.5 lg:w-[18px] lg:h-[18px] shrink-0" />
        <span>{is3D ? '2D' : '3D'}</span>
        <span className="hidden sm:inline">{is3D ? ' 돌아가기' : ' 변환'}</span>
      </button>
    </div>
  );
};
