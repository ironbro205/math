import React from 'react';
import { useStore } from '../store';
import { Canvas2D } from './Canvas2D';
import { Canvas3D } from './Canvas3D';

export const CanvasArea: React.FC = () => {
  const { is3D } = useStore();

  return (
    <div className="w-full h-full relative overflow-hidden bg-white">
      {is3D ? <Canvas3D /> : <Canvas2D />}
    </div>
  );
};
