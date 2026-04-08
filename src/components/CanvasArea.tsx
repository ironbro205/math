import React, { Suspense, lazy } from 'react';
import { useStore } from '../store';
import { Canvas2D } from './Canvas2D';

const Canvas3D = lazy(() =>
  import('./Canvas3D').then(m => ({ default: m.Canvas3D }))
);

export const CanvasArea: React.FC = () => {
  const { is3D } = useStore();

  return (
    <div className="w-full h-full relative overflow-hidden bg-white">
      {is3D ? (
        <Suspense
          fallback={
            <div className="w-full h-full flex items-center justify-center text-gray-400">
              3D 로딩 중...
            </div>
          }
        >
          <Canvas3D />
        </Suspense>
      ) : (
        <Canvas2D />
      )}
    </div>
  );
};
