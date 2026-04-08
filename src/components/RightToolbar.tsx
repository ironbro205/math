import React from 'react';
import { 
  Maximize2, 
  Undo2, 
  Plus, 
  Minus 
} from 'lucide-react';
import { useStore } from '../store';

export const RightToolbar: React.FC = () => {
  const { undo, setZoom, fillColor, setFillColor } = useStore();
  const COLORS = ['#3b82f6', '#ef4444', '#22c55e', '#eab308', '#a855f7', '#f97316'];

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable fullscreen: ${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  };

  return (
    <div className="absolute right-2 sm:right-4 top-2 sm:top-4 flex flex-col gap-2 z-10">
      <div className="bg-[#2a2a40] p-1 sm:p-1.5 rounded-md border border-white/10 shadow-lg flex flex-col gap-0.5 sm:gap-1">
        <button onClick={handleFullscreen} className="p-1.5 sm:p-2 hover:bg-white/10 rounded transition-colors text-gray-300 group relative">
          <Maximize2 size={16} />
          <span className="hidden sm:block absolute right-12 top-1/2 -translate-y-1/2 bg-black text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">전체화면</span>
        </button>
        <button onClick={undo} className="p-1.5 sm:p-2 hover:bg-white/10 rounded transition-colors text-gray-300 group relative">
          <Undo2 size={16} />
          <span className="hidden sm:block absolute right-12 top-1/2 -translate-y-1/2 bg-black text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">되돌리기</span>
        </button>
        <div className="h-[1px] bg-white/10 my-0.5 sm:my-1 mx-2" />
        <button onClick={() => setZoom(z => Math.min(z * 1.2, 5))} className="p-1.5 sm:p-2 hover:bg-white/10 rounded transition-colors text-gray-300 group relative">
          <Plus size={16} />
          <span className="hidden sm:block absolute right-12 top-1/2 -translate-y-1/2 bg-black text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">확대</span>
        </button>
        <button onClick={() => setZoom(z => Math.max(z / 1.2, 0.2))} className="p-1.5 sm:p-2 hover:bg-white/10 rounded transition-colors text-gray-300 group relative">
          <Minus size={16} />
          <span className="hidden sm:block absolute right-12 top-1/2 -translate-y-1/2 bg-black text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">축소</span>
        </button>
        <div className="h-[1px] bg-white/10 my-0.5 sm:my-1 mx-2" />
        <div className="flex flex-col gap-1 sm:gap-1.5 p-0.5 sm:p-1 items-center">
          {COLORS.map(c => (
            <button
              key={c}
              onClick={() => setFillColor(c)}
              className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full border-2 transition-all ${fillColor === c ? 'border-white scale-110' : 'border-transparent hover:scale-110'}`}
              style={{ backgroundColor: c }}
              title="색상 변경"
            />
          ))}
        </div>
      </div>
    </div>
  );
};
