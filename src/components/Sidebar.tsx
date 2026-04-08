import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Lightbulb,
  Box,
  PenTool,
  LayoutGrid,
  X
} from 'lucide-react';
import { CATEGORIES } from '../constants';
import { useStore } from '../store';
import { generatePrismNet } from '../utils/templates';

const iconMap: Record<string, any> = {
  Box,
  PenTool
};

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen = false, onClose }) => {
  const [expandedCategory, setExpandedCategory] = useState<string | null>('prisms');
  const { foldProgress, setFoldProgress, setTool, clearAll, loadTemplate } = useStore();

  const handleSubItemClick = (item: string) => {
    let N = 0;
    if (item === '삼각기둥') N = 3;
    else if (item === '사각기둥') N = 4;
    else if (item === '오각기둥') N = 5;
    else if (item === '육각기둥') N = 6;

    if (N > 0) {
      const lines = generatePrismNet(N);
      loadTemplate(lines);
      onClose?.();
      return;
    }

    if (item === '실선 그리기') setTool('solid');
    else if (item === '점선 그리기') setTool('dashed');
    else if (item === '색 채우기') setTool('fill');
    else if (item === '지우개') setTool('erase');
    else if (item === '전체 삭제') clearAll();
    onClose?.();
  };

  return (
    <div
      className={`w-64 bg-[#1a1a2e] text-white flex flex-col h-[100dvh] border-r border-white/10
        fixed md:static inset-y-0 left-0 z-40
        transform transition-transform duration-200 ease-out
        ${isOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0`}
    >
      {/* Sidebar Header */}
      <div className="p-3 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-2">
          <LayoutGrid size={18} className="text-gray-400" />
          <span className="font-medium text-sm">타일</span>
        </div>
        {/* Mobile close button */}
        <button
          onClick={onClose}
          className="md:hidden p-1 rounded hover:bg-white/10 text-gray-400"
          aria-label="메뉴 닫기"
        >
          <X size={18} />
        </button>
      </div>

      {/* Categories List */}
      <div className="overflow-y-auto custom-scrollbar">
        {CATEGORIES.map((cat) => {
          const Icon = iconMap[cat.icon];
          const isExpanded = expandedCategory === cat.id;

          return (
            <div key={cat.id} className="border-b border-white/5">
              <button
                onClick={() => setExpandedCategory(isExpanded ? null : cat.id)}
                className="w-full p-3 flex items-center gap-3 hover:bg-white/5 transition-colors text-left"
              >
                <div 
                  className="w-6 h-6 rounded-md flex items-center justify-center"
                  style={{ backgroundColor: `${cat.color}20`, color: cat.color }}
                >
                  <Icon size={16} />
                </div>
                <span className="flex-1 text-sm font-medium" style={{ color: cat.color }}>
                  {cat.name}
                </span>
                {isExpanded ? <ChevronDown size={14} className="text-gray-500" /> : <ChevronRight size={14} className="text-gray-500" />}
              </button>

              {isExpanded && cat.subItems && (
                <div className="bg-black/20 py-1">
                  {cat.subItems.map((item, idx) => (
                    <div 
                      key={idx} 
                      onClick={() => handleSubItemClick(item)}
                      className="px-12 py-2 text-xs text-gray-400 hover:text-white hover:bg-white/5 cursor-pointer transition-colors"
                    >
                      {item}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Instructions / How-to Panel */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-4 py-3 border-t border-white/10">
        <div className="flex items-center gap-2 mb-2">
          <Lightbulb size={14} className="text-yellow-400" />
          <span className="text-[11px] font-bold text-gray-300 uppercase tracking-wider">각기둥 그리는 법</span>
        </div>
        <ol className="text-[11px] text-gray-400 leading-relaxed space-y-1.5 list-decimal list-inside">
          <li>
            <span className="text-gray-200">각기둥 선택</span>에서 원하는 모양을 골라
            기본 전개도를 불러오거나, <span className="text-gray-200">실선 그리기</span>로 직접 그립니다.
          </li>
          <li>
            면과 면이 접히는 부분(경첩)은 반드시
            <span className="text-gray-200"> 점선 그리기</span>로 그어야 합니다.
          </li>
          <li>
            <span className="text-gray-200">색 채우기</span>로 각 면에 색을 입힐 수 있습니다.
          </li>
          <li>
            오른쪽 위 <span className="text-gray-200">3D 변환</span> 버튼을 누르면
            전개도가 입체로 바뀝니다.
          </li>
          <li>
            아래 <span className="text-gray-200">펼치기 ↔ 접기</span> 슬라이더로
            접고 펼치는 모습을 관찰해 보세요.
          </li>
        </ol>
        <div className="mt-3 p-2 rounded-md bg-yellow-400/5 border border-yellow-400/20">
          <p className="text-[10px] text-yellow-200/80 leading-relaxed">
            💡 점선이 없는 면끼리는 접히지 않아요. 모든 접는 선을 점선으로 표시해 주세요!
          </p>
        </div>
      </div>

      {/* Folding Slider Section — desktop only (mobile/tablet use bottom bar) */}
      <div className="hidden lg:block p-4 border-t border-white/10 bg-black/10">
        <div className="flex justify-between text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">
          <span>펼치기</span>
          <span>접기</span>
        </div>
        <input
          type="range"
          className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-blue-500"
          min="0"
          max="100"
          value={foldProgress}
          onChange={(e) => setFoldProgress(Number(e.target.value))}
        />
      </div>
    </div>
  );
};
