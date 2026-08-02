import React, { useEffect, useRef, useState } from 'react';
import { Rotate3d, Layers, Settings, Compass, HelpCircle } from 'lucide-react';
import { WorkspaceState } from '../types';
import { getRotationMatrix, eulerToQuaternion, transformPoint, Vector3D } from '../mathUtils';

interface RotationUniverseProps {
  state: WorkspaceState;
  onChange: React.Dispatch<React.SetStateAction<WorkspaceState>>;
}

export default function RotationUniverse({ state, onChange }: RotationUniverseProps) {
  const [activeRotationOrder, setActiveRotationOrder] = useState<'XYZ' | 'YXZ' | 'ZXY' | 'ZYX'>(state.rotationOrder);

  // Synchronize local order to master state
  useEffect(() => {
    onChange(s => ({ ...s, rotationOrder: activeRotationOrder }));
  }, [activeRotationOrder]);

  const matrix = getRotationMatrix(state.eulerX, state.eulerY, state.eulerZ, state.rotationOrder);
  const q = eulerToQuaternion(state.eulerX, state.eulerY, state.eulerZ);

  // Support automated Gimbal lock mode
  const toggleGimbalLock = () => {
    const isLocking = !state.lockMode;
    if (isLocking) {
      onChange(s => ({
        ...s,
        lockMode: true,
        eulerY: 90, // Set Pitch/Y-angle to exactly 90 degrees
      }));
    } else {
      onChange(s => ({
        ...s,
        lockMode: false
      }));
    }
  };

  // Coordinates base axes for visual projection
  const origin: Vector3D = { x: 0, y: 0, z: 0 };
  const axisX: Vector3D = { x: 1, y: 0, z: 0 };
  const axisY: Vector3D = { x: 0, y: 1, z: 0 };
  const axisZ: Vector3D = { x: 0, y: 0, z: 1 };

  // Apply matrix to transform local axes
  const transAxisX = transformPoint(axisX, matrix);
  const transAxisY = transformPoint(axisY, matrix);
  const transAxisZ = transformPoint(axisZ, matrix);

  // Model projection mapping to 2D screen SVG (3D isometric perspective view)
  const scaleVisual = 130;
  const projectPoint = (pt: Vector3D) => {
    // Basic Isometric projection: 
    // x_screen = center_x + (pt.x - pt.z * 0.4) * scale
    // y_screen = center_y - (pt.y - pt.z * 0.4) * scale
    const cx = 175;
    const cy = 175;
    const skewFactor = 0.5;
    return {
      x: cx + (pt.x - pt.z * skewFactor) * scaleVisual,
      y: cy - (pt.y - pt.z * skewFactor) * scaleVisual
    };
  };

  const pOrigin = projectPoint(origin);
  const pX = projectPoint(transAxisX);
  const pY = projectPoint(transAxisY);
  const pZ = projectPoint(transAxisZ);

  // Check if degrees of freedom have been lost
  const isGimbalLocked = Math.abs(Math.abs(state.eulerY) - 90) < 0.1;

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full grid grid-cols-1 lg:grid-cols-12 gap-6 pb-20 scrollbar-none">
      {/* Intro Column */}
      <div className="lg:col-span-12">
        <div className="flex items-center gap-3">
          <Rotate3d className="h-6 w-6 text-blue-600" />
          <h2 className="text-xl font-semibold tracking-tight text-zinc-900">Rotation Universe 旋转宇宙实验室</h2>
        </div>
        <p className="text-zinc-500 font-sans text-xs mt-1 max-w-4xl">
          旋转的本质是坐标系在三维空间中的连续变换与投影。这里通过控制欧拉角、旋转矩阵与四元数，您可以直观理解万向节死锁（Gimbal Lock）的数学成因。
        </p>
      </div>

      {/* Control sliders */}
      <div className="lg:col-span-15 xl:col-span-5 bg-white border border-zinc-200 rounded-xl p-5 space-y-5 flex flex-col justify-between shadow-xs">
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
            <span className="text-xs font-semibold tracking-wider text-zinc-700 flex items-center gap-1.5 uppercase font-sans">
              <Settings className="h-3.5 w-3.5 text-blue-600" /> 欧拉角配置
            </span>
            <span className="text-[10px] text-zinc-400 font-mono">范围: -180° 至 180°</span>
          </div>

          {/* Slider X */}
          <div className="space-y-1">
            <div className="flex justify-between items-center text-xs">
              <label className="text-zinc-750 font-sans flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 bg-red-500 rounded-full inline-block"></span>
                Roll (X 轴滚动)
              </label>
              <span className="text-blue-600 font-semibold font-mono">{state.eulerX}°</span>
            </div>
            <input
              type="range"
              min="-180"
              max="180"
              value={state.eulerX}
              onChange={(e) => onChange(s => ({ ...s, eulerX: parseInt(e.target.value) }))}
              className="w-full accent-blue-600 h-1.5 bg-zinc-100 rounded cursor-pointer"
            />
          </div>

          {/* Slider Y */}
          <div className="space-y-1">
            <div className="flex justify-between items-center text-xs">
              <label className="text-zinc-755 font-sans flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full inline-block"></span>
                Pitch (Y 轴俯仰)
              </label>
              <span className="text-emerald-600 font-semibold font-mono">{state.eulerY}°</span>
            </div>
            <input
              type="range"
              min="-180"
              max="180"
              value={state.eulerY}
              disabled={state.lockMode}
              onChange={(e) => onChange(s => ({ ...s, eulerY: parseInt(e.target.value) }))}
              className="w-full accent-emerald-500 h-1.5 bg-zinc-100 rounded cursor-pointer disabled:opacity-50"
            />
          </div>

          {/* Slider Z */}
          <div className="space-y-1">
            <div className="flex justify-between items-center text-xs">
              <label className="text-zinc-750 font-sans flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 bg-blue-500 rounded-full inline-block"></span>
                Yaw (Z 轴偏航)
              </label>
              <span className="text-blue-600 font-semibold font-mono">{state.eulerZ}°</span>
            </div>
            <input
              type="range"
              min="-180"
              max="180"
              value={state.eulerZ}
              onChange={(e) => onChange(s => ({ ...s, eulerZ: parseInt(e.target.value) }))}
              className="w-full accent-blue-600 h-1.5 bg-zinc-100 rounded cursor-pointer"
            />
          </div>

          {/* Order selection */}
          <div className="pt-3 space-y-2">
            <label className="text-xs text-zinc-500 font-medium block">顺规方式 (Euler Order):</label>
            <div className="grid grid-cols-4 gap-1.5">
              {(['XYZ', 'YXZ', 'ZXY', 'ZYX'] as const).map((ord) => (
                <button
                  key={ord}
                  onClick={() => setActiveRotationOrder(ord)}
                  className={`py-1.5 rounded text-xs font-mono tracking-wider transition-all cursor-pointer border ${
                    activeRotationOrder === ord
                      ? 'bg-zinc-900 border-zinc-900 text-white font-semibold shadow-xs'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-650 hover:text-zinc-900 hover:bg-zinc-100'
                  }`}
                >
                  {ord}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Gimbal Lock Simulator button */}
        <div className="border-t border-zinc-200 pt-4 mt-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-700 font-medium font-sans">
              锁定 Y=90° 测试 Gimbal Lock (万向锁)
            </span>
            <button
              onClick={toggleGimbalLock}
              className={`px-3 py-1 text-xs rounded font-medium transition-all cursor-pointer border ${
                state.lockMode
                  ? 'bg-amber-500 text-white border-amber-600 font-semibold shadow-xs'
                  : 'bg-zinc-100 border-zinc-200 text-zinc-700 hover:bg-zinc-200/60'
              }`}
            >
              {state.lockMode ? "当前：锁定模式" : "启动死锁测试"}
            </button>
          </div>
          <p className="text-[10px] text-zinc-450 leading-relaxed font-sans">
            当 Y 轴旋转到正好 90 度时，你可以尝试更改 X 和 Z 轴滑块。你会发现 X 和 Z 轴在控制完全相同的平面旋转，这就是丢掉一个自由度的直观过程。
          </p>
        </div>
      </div>

      {/* Visual Canvas Rendering */}
      <div className="lg:col-span-4 bg-white border border-zinc-200 rounded-xl p-5 flex flex-col justify-between shadow-xs">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-2 mb-3">
          <span className="text-xs font-semibold tracking-wider text-zinc-700 flex items-center gap-1.5 uppercase font-sans">
            <Compass className="h-4 w-4 text-blue-600" /> 空间变换轴投影
          </span>
          {isGimbalLocked && (
            <span className="px-2 py-0.5 bg-yellow-100 border border-yellow-300 text-[10px] rounded text-yellow-800 font-mono font-medium">
              GIMBAL LOCK ACTIVE
            </span>
          )}
        </div>

        {/* 3D Visual Axes SVG Projection */}
        <div className="flex-1 flex justify-center items-center py-4 bg-zinc-50 border border-zinc-200 rounded-lg relative overflow-hidden h-[240px]">
          <svg width="100%" height="100%" viewBox="0 0 350 350" className="absolute select-none overflow-visible">
            {/* Ambient grid helper */}
            <circle cx="175" cy="175" r="140" fill="none" stroke="rgba(0,0,0,0.05)" strokeWidth="1" strokeDasharray="4 4" />
            <circle cx="175" cy="175" r="90" fill="none" stroke="rgba(0,0,0,0.03)" strokeWidth="1" strokeDasharray="2 2" />
            
            {/* World Reference Dotted Axes (Static) */}
            <line x1="175" y1="35" x2="175" y2="315" stroke="rgba(0,0,0,0.05)" strokeWidth="1" strokeDasharray="3 3" />
            <line x1="35" y1="175" x2="315" y2="175" stroke="rgba(0,0,0,0.05)" strokeWidth="1" strokeDasharray="3 3" />

            {/* Rotated Axis vector lines derived from Projection matrix */}
            {/* Rotated X - Red */}
            <line 
              x1={pOrigin.x} y1={pOrigin.y} 
              x2={pX.x} y2={pX.y} 
              stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" 
            />
            {/* Rotated Y - Green */}
            <line 
              x1={pOrigin.x} y1={pOrigin.y} 
              x2={pY.x} y2={pY.y} 
              stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" 
            />
            {/* Rotated Z - Blue */}
            <line 
              x1={pOrigin.x} y1={pOrigin.y} 
              x2={pZ.x} y2={pZ.y} 
              stroke="#3b82f6" strokeWidth="2.5" strokeLinecap="round" 
            />

            {/* Axis arrow tips */}
            <circle cx={pX.x} cy={pX.y} r="4.5" fill="#ef4444" />
            <circle cx={pY.x} cy={pY.y} r="4.5" fill="#10b981" />
            <circle cx={pZ.x} cy={pZ.y} r="4.5" fill="#3b82f6" />

            {/* Origin element */}
            <circle cx={pOrigin.x} cy={pOrigin.y} r="5.5" fill="#ffffff" stroke="#D4D4D8" strokeWidth="2" />

            {/* Texts */}
            <text x={pX.x + 10} y={pX.y + 4} fill="#ef4444" className="font-mono text-xs font-semibold">X' (Roll)</text>
            <text x={pY.x - 5} y={pY.y - 10} fill="#10b981" className="font-mono text-xs font-semibold">Y' (Pitch)</text>
            <text x={pZ.x + 8} y={pZ.y + 12} fill="#3b82f6" className="font-mono text-xs font-semibold">Z' (Yaw)</text>
          </svg>
        </div>

        <p className="text-[10px] text-zinc-450 font-sans mt-3 text-center">
          空间投影矢量线 (X': Roll[红], Y': Pitch[绿], Z': Yaw[蓝])
        </p>
      </div>

      {/* Numerical Matrices and Quaternions display */}
      <div className="lg:col-span-3 bg-white border border-zinc-200 rounded-xl p-5 space-y-4 flex flex-col justify-between shadow-sm">
        <div>
          <span className="text-xs font-semibold tracking-wider text-zinc-700 flex items-center gap-1.5 uppercase font-sans border-b border-zinc-100 pb-2 mb-3">
            <Layers className="h-4 w-4 text-blue-600" /> 空间解析面板
          </span>

          {/* Matrix display */}
          <div className="space-y-2">
            <span className="text-[10px] font-mono text-zinc-450 block uppercase">三维旋转矩阵 4x4:</span>
            <div className="bg-zinc-50 p-3 rounded border border-zinc-150 font-mono text-[9px] text-blue-800 space-y-1.5 shadow-inner">
              <div className="flex justify-between">
                <span>{matrix[0].toFixed(2)}</span>
                <span>{matrix[1].toFixed(2)}</span>
                <span>{matrix[2].toFixed(2)}</span>
                <span>0.00</span>
              </div>
              <div className="flex justify-between">
                <span>{matrix[4].toFixed(2)}</span>
                <span>{matrix[5].toFixed(2)}</span>
                <span>{matrix[6].toFixed(2)}</span>
                <span>0.00</span>
              </div>
              <div className="flex justify-between">
                <span>{matrix[8].toFixed(2)}</span>
                <span>{matrix[9].toFixed(2)}</span>
                <span>{matrix[10].toFixed(2)}</span>
                <span>0.00</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>0.00</span>
                <span>0.00</span>
                <span>0.00</span>
                <span>1.00</span>
              </div>
            </div>
          </div>

          {/* Quaternion display */}
          <div className="space-y-2 mt-4">
            <span className="text-[10px] font-mono text-emerald-600 block uppercase font-semibold">四元数 Quaternion q:</span>
            <div className="bg-zinc-50 border border-zinc-150 p-3 rounded space-y-2 shadow-inner">
              <div className="flex flex-col gap-1 font-mono text-[10px] text-zinc-700">
                <div className="flex justify-between"><span className="text-zinc-400">W (实面):</span> <span className="text-zinc-900 font-bold">{q[0].toFixed(4)}</span></div>
                <div className="flex justify-between"><span className="text-zinc-400">X (i 矢量):</span> <span className="text-zinc-900 font-bold">{q[1].toFixed(4)}</span></div>
                <div className="flex justify-between"><span className="text-zinc-400">Y (j 矢量):</span> <span className="text-zinc-900 font-bold">{q[2].toFixed(4)}</span></div>
                <div className="flex justify-between"><span className="text-zinc-400">Z (k 矢量):</span> <span className="text-zinc-900 font-bold">{q[3].toFixed(4)}</span></div>
              </div>
              <div className="text-[9px] text-zinc-450 leading-tight font-sans border-t border-zinc-200 pt-1.5">
                通过纯四维复空间表示无锁自乘，从底数上终结了旋转锁。
              </div>
            </div>
          </div>
        </div>

        <div className="bg-blue-50/50 border border-blue-100 p-2.5 rounded text-[9.5px] leading-relaxed text-zinc-650">
          <span className="text-blue-700 font-semibold block uppercase">信息窗口:</span> 顺规方式 XYZ/ZYX 会从根本层更改坐标空间自洽欧拉的求解阶。
        </div>
      </div>
    </div>
  );
}
