import React, { useState, useEffect } from 'react';
import { Compass, Grid3X3, Sliders, Box, HelpCircle } from 'lucide-react';
import { WorkspaceState } from '../types';
import { multiply4x4, translation4x4, scale4x4, skewX4x4, transformPoint, Vector3D } from '../mathUtils';

interface HomogeneousSpaceProps {
  state: WorkspaceState;
  onChange: React.Dispatch<React.SetStateAction<WorkspaceState>>;
}

export default function HomogeneousSpace({ state, onChange }: HomogeneousSpaceProps) {
  const [activeSpace, setActiveSpace] = useState<'2D' | '3D_Cartesian' | '4D_Homogeneous' | 'Projective'>('4D_Homogeneous');

  useEffect(() => {
    onChange(s => ({ ...s, coordSpace: activeSpace }));
  }, [activeSpace]);

  // Handle updates to sliders
  const updateState = (key: keyof WorkspaceState, val: any) => {
    onChange(s => ({ ...s, [key]: val }));
  };

  // Compose Homogeneous Transform Matrix: H = Translation * Scale * Skew
  const T = translation4x4(state.tx, state.ty, state.tz);
  const S = scale4x4(1.0, 1.0, 1.0); // uniform scale for demonstration
  const Skew = skewX4x4(state.affineSkew);
  
  // Custom interactive 4x4 coordinate mapping
  let H = multiply4x4(T, multiply4x4(S, Skew));
  // Adjust the Bottom right [3][3] or w scaling factor explicitly for visual learning
  H[15] = state.tw; // Inject user w-multiplier

  // 3D Grid of vertices for visual warping
  const makeWarpedGrid = () => {
    const pts: Vector3D[] = [];
    const size = 3;
    for (let x = -size; x <= size; x++) {
      for (let y = -size; y <= size; y++) {
        pts.push({ x: x * 0.4, y: y * 0.4, z: 0, w: 1 });
      }
    }
    return pts;
  };

  // Calculate projected 2D screen positions of grid vertices (or warped shapes)
  const renderPoints = makeWarpedGrid().map((pt, index) => {
    // 1. Apply customized 4x4 Homogeneous transform matrix
    let transformed = transformPoint(pt, H);
    
    // 2. Perform perspective coordinate division matching standard OpenGL / Projective division: divide x, y, z by w
    const wDiv = (transformed.w !== undefined && transformed.w !== 0) ? transformed.w : 1.0;
    
    // Divide Cartesian coordinates down
    const xProjected = transformed.x / wDiv;
    const yProjected = transformed.y / wDiv;

    // Center in 320x320 SVG Canvas
    const cx = 175;
    const cy = 175;
    const scale = 110;

    return {
      ox: cx + pt.x * scale,
      oy: cy - pt.y * scale,
      x: cx + xProjected * scale,
      y: cy - yProjected * scale,
      w: wDiv
    };
  });

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full grid grid-cols-1 lg:grid-cols-12 gap-6 pb-20 scrollbar-none">
      {/* Intro Column */}
      <div className="lg:col-span-12">
        <div className="flex items-center gap-3">
          <Grid3X3 className="h-6 w-6 text-indigo-600" />
          <h2 className="text-xl font-semibold tracking-tight text-zinc-900">Homogeneous Space 齐次空间实验室</h2>
        </div>
        <p className="text-zinc-500 font-sans text-xs mt-1 max-w-4xl">
          为什么 3D 空间的坐标变换需要 4D 齐次矩阵才能表达？本实验室用高阶降维投影为您生动呈现矩阵平移背后的四维几何本质。
        </p>
      </div>

      {/* Mode selectors and sliders */}
      <div className="lg:col-span-15 xl:col-span-5 bg-white border border-zinc-200 rounded-xl p-5 space-y-5 flex flex-col justify-between shadow-xs">
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-xs text-zinc-500 font-semibold uppercase tracking-wider block">选择数学空间维度 (Space Theme):</label>
            <div className="grid grid-cols-2 gap-1.5">
              {(['2D', '3D_Cartesian', '4D_Homogeneous', 'Projective'] as const).map((space) => (
                <button
                  key={space}
                  onClick={() => setActiveSpace(space)}
                  className={`py-2 rounded text-xs font-mono tracking-wider transition-all cursor-pointer border ${
                    activeSpace === space
                      ? 'bg-zinc-900 border-zinc-900 text-white font-semibold shadow-xs'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-650 hover:text-zinc-900 hover:bg-zinc-100/50'
                  }`}
                >
                  {space === '2D' ? '2D Plane (仿射)' :
                   space === '3D_Cartesian' ? '3D Cartesian (经典)' :
                   space === '4D_Homogeneous' ? '4D Homogeneous' :
                   'Projective Space (投影分量)'}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-zinc-100 pt-4 space-y-4">
            <span className="text-xs font-semibold tracking-wider text-zinc-750 flex items-center gap-1.5 uppercase font-sans">
              <Sliders className="h-4 w-4 text-indigo-600" /> 仿射与投影参数调节
            </span>

            {/* Scale Slider X / Translation X */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-700 font-sans font-medium">Translation X (平移偏移)</span>
                <span className="text-indigo-600 font-mono font-semibold">{state.tx.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="-1"
                max="1"
                step="0.05"
                value={state.tx}
                onChange={(e) => updateState('tx', parseFloat(e.target.value))}
                className="w-full h-1.5 bg-zinc-100 rounded cursor-pointer"
              />
            </div>

            {/* Translation Y */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-700 font-sans font-medium">Translation Y (平移偏移)</span>
                <span className="text-indigo-600 font-mono font-semibold">{state.ty.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="-1"
                max="1"
                step="0.05"
                value={state.ty}
                onChange={(e) => updateState('ty', parseFloat(e.target.value))}
                className="w-full h-1.5 bg-zinc-100 rounded cursor-pointer"
              />
            </div>

            {/* Skew Factor */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-700 font-sans font-medium">Skew Shear X (仿射错切程度)</span>
                <span className="text-amber-600 font-mono font-semibold">{state.affineSkew.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="-1"
                max="1"
                step="0.05"
                value={state.affineSkew}
                onChange={(e) => updateState('affineSkew', parseFloat(e.target.value))}
                className="w-full h-1.5 bg-zinc-100 rounded cursor-pointer"
              />
            </div>

            {/* w-component scaler */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-700 font-sans font-medium flex items-center gap-1.5">
                  <span className="bg-emerald-50 text-emerald-600 border border-emerald-200/50 p-0.5 px-1.5 rounded text-[9px] uppercase tracking-wide font-sans font-bold">Prism W</span>
                  w-分量比例 (Perspective W)
                </span>
                <span className="text-emerald-600 font-mono font-semibold">{state.tw.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0.2"
                max="2.5"
                step="0.05"
                value={state.tw}
                onChange={(e) => updateState('tw', parseFloat(e.target.value))}
                className="w-full h-1.5 bg-zinc-100 rounded cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Explain Card */}
        <div className="bg-indigo-50/50 border border-indigo-100 p-3.5 rounded text-[10.5px] leading-relaxed text-zinc-650 mt-4 font-sans shadow-inner">
          <strong className="text-indigo-755 font-bold block mb-1 flex items-center gap-1">
            💡 图形学数学法则
          </strong>
          {activeSpace === 'Projective' 
            ? "在透视投影空间，w 分量代表顶点的深度倒数。当 w 的数值减小时，投影坐标 (X/w, Y/w) 迅速变大，图形产生强烈透视形变，这就是透视除积的数学原理。"
            : "普通 3x3 矩阵无法实现平移！因为平移不属于线性变换（平移保留原点不变的线性法则失效）。通过升维到 4D，以 [x y z 1]^T 齐次表示并在第四轴作线性变换，可以完美统一图形流水运算。"
          }
        </div>
      </div>

      {/* Grid mapping visualization */}
      <div className="lg:col-span-4 bg-white border border-zinc-200 rounded-xl p-5 flex flex-col justify-between shadow-xs">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-2 mb-3">
          <span className="text-xs font-semibold tracking-wider text-zinc-700 flex items-center gap-1.5 uppercase font-sans">
            <Compass className="h-4 w-4 text-indigo-600" /> 四维矩阵降维映射平面
          </span>
          <span className="px-2 py-0.5 bg-zinc-100 text-[9px] rounded text-zinc-500 font-mono uppercase font-bold tracking-wider">
            MATRIX GRID VIEW
          </span>
        </div>

        <div className="flex-1 flex justify-center items-center py-4 bg-zinc-50 border border-zinc-200 rounded-lg relative overflow-hidden h-[240px]">
          <svg width="100%" height="100%" viewBox="0 0 350 350" className="absolute select-none overflow-visible">
            {/* Ambient Cartesian Axis representation */}
            <line x1="175" y1="20" x2="175" y2="330" stroke="rgba(0,0,0,0.06)" strokeWidth="1" />
            <line x1="20" y1="175" x2="330" y2="175" stroke="rgba(0,0,0,0.06)" strokeWidth="1" />

            {/* Static Reference grid point outlines */}
            {renderPoints.map((pt, index) => (
              <circle key={`ref-${index}`} cx={pt.ox} cy={pt.oy} r="1.5" fill="rgba(180, 83, 9, 0.15)" />
            ))}

            {/* Interactive transform connections */}
            {renderPoints.map((pt, index) => (
              <line key={`conn-${index}`} x1={pt.ox} y1={pt.oy} x2={pt.x} y2={pt.y} stroke="rgba(99, 102, 241, 0.15)" strokeWidth="1" />
            ))}

            {/* Transformed interactive grid points */}
            {renderPoints.map((pt, index) => {
              // Scale color saturation/brightness based on w division multiplier
              const scaleColor = pt.w < 1 ? '#10b981' : pt.w > 1.2 ? '#f59e0b' : '#6366f1';
              return (
                <circle 
                  key={`pt-${index}`} 
                  cx={pt.x} 
                  cy={pt.y} 
                  r={Math.max(2, 6 / pt.w)} 
                  fill={scaleColor} 
                />
              );
            })}

            {/* Visual warped bounding box lines to represent shear / translate warp */}
            {state.affineSkew !== 0 && (
              <polygon 
                points={`
                  ${renderPoints[0].x},${renderPoints[0].y}
                  ${renderPoints[6].x},${renderPoints[6].y}
                  ${renderPoints[48].x},${renderPoints[48].y}
                  ${renderPoints[42].x},${renderPoints[42].y}
                `}
                fill="none"
                stroke="rgba(245, 158, 11, 0.3)"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />
            )}
          </svg>
        </div>

        <p className="text-[10px] text-zinc-450 font-sans mt-3 text-center">
          金色点代表 2D 仿射前原位，彩色电极表明 H 矩阵变换降投影后之形位
        </p>
      </div>

      {/* Bottom right detailed numeric homogeneous formula grid */}
      <div className="lg:col-span-3 bg-white border border-zinc-200 rounded-xl p-5 space-y-4 flex flex-col justify-between shadow-sm">
        <div>
          <span className="text-xs font-semibold tracking-wider text-zinc-700 flex items-center gap-1.5 uppercase font-sans border-b border-zinc-100 pb-2 mb-3">
            <Box className="h-4 w-4 text-emerald-600" /> 齐次变换矩阵 H
          </span>

          {/* Matrix formula container */}
          <div className="space-y-3">
            <div className="bg-zinc-50 border border-zinc-150 p-2.5 rounded text-[10px] font-mono text-zinc-750 space-y-2 shadow-inner">
              <div className="flex justify-between border-b border-zinc-200 pb-1 text-[9px] text-zinc-400 font-bold uppercase">
                <span>Row</span><span>Col.1</span><span>Col.2</span><span>Col.3</span><span>Col.4</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-650">R0:</span>
                <span>{H[0].toFixed(1)}</span><span>{H[1].toFixed(1)}</span><span>{H[2].toFixed(1)}</span><span className="text-blue-600 font-bold">{H[3].toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-650">R1:</span>
                <span>{H[4].toFixed(1)}</span><span>{H[5].toFixed(1)}</span><span>{H[6].toFixed(1)}</span><span className="text-blue-600 font-bold">{H[7].toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-650">R2:</span>
                <span>{H[8].toFixed(1)}</span><span>{H[9].toFixed(1)}</span><span>{H[10].toFixed(1)}</span><span className="text-blue-600 font-bold">{H[11].toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-t border-zinc-200 pt-1.5 font-semibold">
                <span className="text-zinc-650 text-[10px]">R3:</span>
                <span className="text-emerald-600">{H[12].toFixed(1)}</span><span className="text-emerald-600">{H[13].toFixed(1)}</span><span className="text-emerald-600">{H[14].toFixed(1)}</span><span className="text-white font-mono text-[11px] bg-[#161619] px-1.5 py-0.5 border border-zinc-800 rounded">{H[15].toFixed(2)}</span>
              </div>
            </div>

            <div className="space-y-1 bg-zinc-50 p-2.5 border border-zinc-150 rounded shadow-xs">
              <span className="text-[10px] font-semibold text-zinc-500 block font-sans">齐次乘法公式推导：</span>
              <div className="font-mono text-[10px] text-zinc-450 leading-relaxed">
                v_x' = 1.0 * x + {state.affineSkew.toFixed(1)} * y + {state.tx.toFixed(1)} * w<br />
                v_y' = 1.0 * y + {state.ty.toFixed(1)} * w<br />
                v_w' = {state.tw.toFixed(1)} * w
              </div>
            </div>
          </div>
        </div>

        <div className="text-[9.5px] text-blue-700 font-sans leading-relaxed bg-blue-50/40 p-2.5 border border-blue-150 rounded">
          最后一列代表平移向量因子，必须由 w=1.0 顶点的乘法投影才起全效作用。
        </div>
      </div>
    </div>
  );
}
