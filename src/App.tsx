import React, { useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { FloatingToolbar } from './components/FloatingToolbar';
import { RightToolbar } from './components/RightToolbar';
import { CanvasArea } from './components/CanvasArea';
import { MobileBottomBar } from './components/MobileBottomBar';

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-white font-sans">
      {/* Left Sidebar (desktop: always visible, mobile: overlay) */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/40 z-30"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col relative min-w-0">
        {/* Top Header */}
        <Header onMenuClick={() => setSidebarOpen(true)} />

        {/* Canvas Area */}
        <main className="flex-1 relative bg-white overflow-hidden">
          <CanvasArea />

          {/* Right Sidebar Toolbar */}
          <RightToolbar />

          {/* Bottom Floating Toolbar */}
          <FloatingToolbar />

          {/* Mobile/Tablet Fold Slider */}
          <MobileBottomBar />
        </main>
      </div>
    </div>
  );
}
