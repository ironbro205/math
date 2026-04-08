import React from 'react';
import { useStore } from '../store';

export const MobileBottomBar: React.FC = () => {
  const { foldProgress, setFoldProgress } = useStore();

  return (
    <div className="lg:hidden absolute bottom-0 left-0 right-0 bg-[#1a1a2e]/95 backdrop-blur-sm border-t border-white/10 px-4 pt-2 pb-3 z-10">
      <div className="flex items-center gap-3 max-w-md mx-auto">
        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider shrink-0">펼치기</span>
        <input
          type="range"
          className="flex-1 h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-blue-500"
          min="0"
          max="100"
          value={foldProgress}
          onChange={(e) => setFoldProgress(Number(e.target.value))}
          aria-label="접기 진행도"
        />
        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider shrink-0">접기</span>
      </div>
    </div>
  );
};
