import React from 'react';
import { Menu } from 'lucide-react';

interface HeaderProps {
  onMenuClick?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onMenuClick }) => {
  return (
    <header className="h-12 bg-[#1a1a2e] text-white flex items-center justify-between px-3 sm:px-4 border-b border-white/10">
      <div className="flex items-center gap-2 sm:gap-4 min-w-0">
        {/* Mobile hamburger — hidden on md+ where sidebar is always visible */}
        <button
          onClick={onMenuClick}
          className="md:hidden p-1.5 -ml-1 rounded hover:bg-white/10 text-gray-300 shrink-0"
          aria-label="메뉴 열기"
        >
          <Menu size={20} />
        </button>
        <span className="text-sm sm:text-base text-gray-100 font-medium truncate">각기둥 전개도 그리기</span>
      </div>
      <span className="text-[10px] sm:text-xs text-gray-400 shrink-0 ml-2">made by. 철쌤</span>
    </header>
  );
};
