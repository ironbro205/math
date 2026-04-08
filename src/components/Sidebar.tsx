import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Lightbulb,
  Eye,
  Pencil,
  X
} from 'lucide-react';
import { CATEGORIES } from '../constants';
import { useStore } from '../store';
import { generatePrismNet, generatePrismStarter } from '../utils/templates';

const iconMap: Record<string, any> = {
  Eye,
  Pencil
};

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen = false, onClose }) => {
  const [expandedCategory, setExpandedCategory] = useState<string | null>('starters');
  const { foldProgress, setFoldProgress, loadTemplate } = useStore();

  const handleSubItemClick = (categoryId: string, item: string) => {
    let N = 0;
    if (item === '삼각기둥') N = 3;
    else if (item === '사각기둥') N = 4;
    else if (item === '오각기둥') N = 5;
    else if (item === '육각기둥') N = 6;

    if (N === 0) return;

    if (categoryId === 'examples') {
      // Show full reference net
      loadTemplate(generatePrismNet(N));
    } else if (categoryId === 'starters') {
      // Show only the base(s) — student completes the rest
      loadTemplate(generatePrismStarter(N));
    }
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
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/school-logo.webp"
            alt="천안청당초등학교 교표"
            className="w-7 h-7 object-contain shrink-0"
          />
          <span className="font-medium text-sm truncate">천안청당초등학교</span>
        </div>
        {/* Mobile close button */}
        <button
          onClick={onClose}
          className="md:hidden p-1 rounded hover:bg-white/10 text-gray-400 shrink-0"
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
                  {Icon && <Icon size={16} />}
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
                      onClick={() => handleSubItemClick(cat.id, item)}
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
          <span className="text-[11px] font-bold text-gray-300 uppercase tracking-wider">전개도 그리는 법</span>
        </div>
        <ol className="text-[11px] text-gray-400 leading-relaxed space-y-1.5 list-decimal list-inside">
          <li><span className="text-green-300">각기둥 그리기</span>에서 모양 선택 (밑면이 나타남)</li>
          <li>나머지 옆면과 윗면을 직접 그려 전개도 완성</li>
          <li>접는 선은 <span className="text-gray-200">점선</span>으로 긋기</li>
          <li><span className="text-gray-200">3D 변환</span>으로 접히는 모습 확인</li>
        </ol>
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
