import React, { useEffect, useState, useRef } from 'react';
import { Layers, Play, Pause, Plus, Trash2, Key, Sliders, Settings } from 'lucide-react';
import { BoneJoint, AnimationKeyframe, WorkspaceState } from '../types';
import { solveSkeletonFK } from '../mathUtils';

interface SkeletonAnimationStudioProps {
  state: WorkspaceState;
  onChange: React.Dispatch<React.SetStateAction<WorkspaceState>>;
}

export default function SkeletonAnimationStudio({ state, onChange }: SkeletonAnimationStudioProps) {
  const [isPlaying, setIsPlaying] = useState(state.isPlaying);
  const [currentFrame, setCurrentFrame] = useState(state.currentFrame);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Default initial keyframes if none exist
  useEffect(() => {
    if (state.keyframes.length === 0) {
      const initialKeyframes: AnimationKeyframe[] = [
        {
          frame: 0,
          boneAngles: { "b1": 0, "b2": 25, "b3": 15 }
        },
        {
          frame: 30,
          boneAngles: { "b1": 45, "b2": -15, "b3": 55 }
        },
        {
          frame: 60,
          boneAngles: { "b1": 0, "b2": 25, "b3": 15 }
        }
      ];
      onChange(s => ({ ...s, keyframes: initialKeyframes }));
    }
  }, []);

  // Solve bone endpoints using FK
  const solvedBones = solveSkeletonFK(state.bones);

  // Playback timer effects
  useEffect(() => {
    if (isPlaying) {
      timerRef.current = setInterval(() => {
        setCurrentFrame(prev => {
          const next = prev >= 60 ? 0 : prev + 1;
          return next;
        });
      }, 70);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying]);

  // Synchronize playing and currentFrame states with unified state context
  useEffect(() => {
    onChange(s => ({ ...s, isPlaying, currentFrame }));
  }, [isPlaying, currentFrame]);

  // Handle frame selection & skeletal angle interpolation (Animation interpolation between nearest keyframes)
  useEffect(() => {
    if (state.keyframes.length === 0) return;

    // Find bounding keyframes
    const sorted = [...state.keyframes].sort((a, b) => a.frame - b.frame);
    let prevK = sorted[0];
    let nextK = sorted[sorted.length - 1];

    for (let i = 0; i < sorted.length; i++) {
      if (sorted[i].frame <= currentFrame) {
        prevK = sorted[i];
      }
      if (sorted[i].frame >= currentFrame) {
        nextK = sorted[i];
        break;
      }
    }

    let ratio = 0;
    if (nextK.frame !== prevK.frame) {
      ratio = (currentFrame - prevK.frame) / (nextK.frame - prevK.frame);
    }

    // Linearly interpolate angles for each bone
    const updatedBones = state.bones.map(bone => {
      const prevAngle = prevK.boneAngles[bone.id] ?? bone.baseAngle;
      const nextAngle = nextK.boneAngles[bone.id] ?? bone.baseAngle;
      const interpolatedAngle = prevAngle + (nextAngle - prevAngle) * ratio;
      return {
        ...bone,
        angle: interpolatedAngle
      };
    });

    onChange(s => ({ ...s, bones: updatedBones }));
  }, [currentFrame, state.keyframes]);

  // Save current angles as keyframe
  const saveKeyframe = () => {
    const activeAngles: Record<string, number> = {};
    state.bones.forEach(b => {
      activeAngles[b.id] = b.angle;
    });

    const existingIdx = state.keyframes.findIndex(kf => kf.frame === currentFrame);
    const newKeyframe: AnimationKeyframe = {
      frame: currentFrame,
      boneAngles: activeAngles
    };

    let updatedKfList = [...state.keyframes];
    if (existingIdx !== -1) {
      updatedKfList[existingIdx] = newKeyframe;
    } else {
      updatedKfList.push(newKeyframe);
    }

    onChange(s => ({ ...s, keyframes: updatedKfList }));
  };

  const clearKeyframe = () => {
    const updatedKfList = state.keyframes.filter(kf => kf.frame !== currentFrame);
    onChange(s => ({ ...s, keyframes: updatedKfList }));
  };

  const updateBoneAngle = (boneId: string, val: number) => {
    // If playing, pause first to let user adjust properties
    if (isPlaying) setIsPlaying(false);
    
    onChange(s => ({
      ...s,
      bones: s.bones.map(b => b.id === boneId ? { ...b, angle: val } : b)
    }));
  };

  // Bone skin vertices mapping deformation visual demonstration helper
  const renderSkinMesh = () => {
    const points: { x: number; y: number }[] = [];
    const step = 8;
    
    // Draw an envelope outline around the calculated bones endpoints to show dynamic vertex skinning
    const screenX = (val: number) => 175 + val;
    // Centralize the bone chain on the Y-axis:
    // With physical FK coordinates ranging from -100 (b0 y root) to 30 (b3 y tip at rest),
    // the system center in FK coordinate space is -35.
    // Mapping -35 to SVG center 140 gives: screenY = 140 - (val - (-35)) = 105 - val.
    const screenY = (val: number) => 105 - val;

    // Anchor joint locations
    const joint0 = { x: screenX(0), y: screenY(-100) }; // base physical origin representing Root body coordinate
    
    const b1 = solvedBones[0]; // base hip bone
    const b2 = solvedBones[1]; // torso spine bone
    const b3 = solvedBones[2]; // arm/wing bone

    // Real-time world positions mapping
    const p1 = { x: screenX(b1.x || 0), y: screenY(b1.y || 0) };
    const p2 = { x: screenX(b2.x || 0), y: screenY(b2.y || 0) };
    const p3 = { x: screenX(b3.x || 0), y: screenY(b3.y || 0) };

    // Vertex skinning profile mesh contouring
    const path = `
      M ${joint0.x - 20} ${joint0.y}
      Q ${p1.x - 18} ${p1.y} ${p2.x - 15} ${p2.y}
      Q ${p2.x - 10} ${p2.y - 10} ${p3.x - 5} ${p3.y - 12}
      L ${p3.x + 5} ${p3.y + 12}
      Q ${p2.x + 10} ${p2.y + 10} ${p2.x + 15} ${p2.y}
      Q ${p1.x + 18} ${p1.y} ${joint0.x + 20} ${joint0.y}
      Z
    `;

    return { path, p1, p2, p3, base: joint0 };
  };

  const { path: meshPath, p1, p2, p3, base } = renderSkinMesh();

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full grid grid-cols-1 lg:grid-cols-12 gap-6 pb-20 scrollbar-none">
      {/* Intro Column */}
      <div className="lg:col-span-12">
        <div className="flex items-center gap-3">
          <Layers className="h-6 w-6 text-indigo-600" />
          <h2 className="text-xl font-semibold tracking-tight text-zinc-900">Skeleton Animation Studio 骨骼动画工作室</h2>
        </div>
        <p className="text-zinc-500 font-sans text-xs mt-1 max-w-4xl">
          模拟游戏角色与 3D 角色的骨骼蒙皮动画链。点击时间轴播放并在各个插值帧（Keyframe）保存骨骼姿态，理解正向动力学（FK）矩阵层级合并如何驱动附着的几何网格进行光滑形变。
        </p>
      </div>

      {/* Bones Hierarchy Angles Controls */}
      <div className="lg:col-span-15 xl:col-span-4 bg-white border border-zinc-200 rounded-xl p-5 space-y-4 flex flex-col justify-between shadow-xs">
        <div className="space-y-4">
          <span className="text-xs font-semibold tracking-wider text-zinc-700 flex items-center gap-1.5 uppercase font-sans border-b border-zinc-100 pb-2 mb-2">
            <Sliders className="h-4 w-4 text-indigo-600" /> 骨骼关节分级控制器 (FK)
          </span>

          {state.bones.map((bone, idx) => (
            <div key={bone.id} className="space-y-1">
              <div className="flex justify-between items-center text-xs text-zinc-700">
                <span className="font-sans font-medium">{bone.name}</span>
                <span className="text-indigo-600 font-semibold font-mono">{Math.round(bone.angle)}°</span>
              </div>
              <input
                type="range"
                min="-90"
                max="90"
                value={Math.round(bone.angle)}
                onChange={(e) => updateBoneAngle(bone.id, parseInt(e.target.value))}
                className="w-full h-1.5 bg-zinc-100 rounded cursor-pointer accent-indigo-600"
              />
              <div className="flex justify-between text-[9px] text-zinc-400 font-mono">
                <span>Min: -90°</span>
                <span>Skin Weight: {(bone.weight * 100).toFixed(0)}%</span>
              </div>
            </div>
          ))}
        </div>

        {/* Dynamic skin weights explain */}
        <div className="bg-indigo-50/50 border border-indigo-100 p-3 rounded text-[10.5px] leading-relaxed text-zinc-650 mt-3 shadow-inner">
          <strong className="text-indigo-755 font-bold block mb-1">💡 顶点蒙皮物理矩阵法则：</strong>
          对手臂及角色模型的顶点进行渲染时，v_skinned = sum(w_i * M_i * v)，即所有关联骨骼的相对运动变换乘以顶点分配权重，得到完美平滑弯曲的边缘轮廓，无拼缝撕裂痕迹。
        </div>
      </div>

      {/* Active 3D Skin Matrix simulation canvas */}
      <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-5 flex flex-col justify-between shadow-xs">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-2 mb-3">
          <span className="text-xs font-semibold tracking-wider text-zinc-700 flex items-center gap-1.5 uppercase font-sans">
            <Settings className="h-4 w-4 text-emerald-600" /> 交互式骨骼与蒙皮流变预览
          </span>
          <span className="px-2 py-0.5 bg-zinc-100 text-[9px] rounded text-indigo-700 font-mono font-bold tracking-wider uppercase">
            KEYFRAME INTERP: ACTIVE
          </span>
        </div>

        {/* Render skeletal mesh & joint lines */}
        <div className="flex-1 flex justify-center items-center py-4 bg-zinc-50 rounded-lg border border-zinc-200 relative overflow-hidden h-[240px]">
          <svg width="100%" height="105%" viewBox="0 0 350 280" className="absolute select-none overflow-visible">
            {/* Soft Ambient mesh grid backgrounds */}
            <circle cx="175" cy="140" r="110" fill="none" stroke="rgba(0,0,0,0.04)" strokeWidth="1" strokeDasharray="3 3" />

            {/* Skinned dynamic contour polygon (Vertex Skinning representation) */}
            <path 
              d={meshPath} 
              fill="rgba(99, 102, 241, 0.08)" 
              stroke="rgba(99, 102, 241, 0.45)" 
              strokeWidth="2" 
              className="transition-all duration-300 ease-out"
            />

            {/* World Joint 0 to Joint 1 link */}
            <line x1={base.x} y1={base.y} x2={p1.x} y2={p1.y} stroke="#f59e0b" strokeWidth="4" strokeLinecap="round" />
            {/* Joint 1 to Joint 2 link */}
            <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#10b981" strokeWidth="3.5" strokeLinecap="round" />
            {/* Joint 2 to Joint 3 link */}
            <line x1={p2.x} y1={p2.y} x2={p3.x} y2={p3.y} stroke="#3b82f6" strokeWidth="3" strokeLinecap="round" />

            {/* Joints anchor circles */}
            <circle cx={base.x} cy={base.y} r="6.5" fill="#64748b" stroke="#ffffff" strokeWidth="1.5" />
            <circle cx={p1.x} cy={p1.y} r="5.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1" />
            <circle cx={p2.x} cy={p2.y} r="4.5" fill="#10b981" stroke="#ffffff" strokeWidth="1" />
            <circle cx={p3.x} cy={p3.y} r="3.5" fill="#3b82f6" stroke="#ffffff" strokeWidth="1" />

            {/* Dynamic joint labels */}
            <text x={base.x + 12} y={base.y + 3} fill="#71717A" className="font-sans text-[9px] font-bold">Root</text>
            <text x={p1.x + 12} y={p1.y + 3} fill="#f59e0b" className="font-sans text-[9px] font-bold">Elbow</text>
            <text x={p2.x + 12} y={p2.y + 3} fill="#10b981" className="font-sans text-[9px] font-bold">Wrist</text>
            <text x={p3.x + 10} y={p3.y - 4} fill="#3b82f6" className="font-sans text-[9px] font-bold">Tip</text>
          </svg>
        </div>

        <p className="text-[10px] text-zinc-450 font-sans mt-3 text-center">
          橙色/绿色/蓝色链条代表骨骼层级。半透明蒙皮包络展现顶点依附局部权重绑定运算出的光滑膨胀形变
        </p>
      </div>

      {/* Blender Interactive Timeline */}
      <div className="lg:col-span-3 bg-white border border-zinc-200 rounded-xl p-5 space-y-4 flex flex-col justify-between shadow-sm">
        <div>
          <span className="text-xs font-semibold tracking-wider text-zinc-700 flex items-center gap-1.5 uppercase font-sans border-b border-zinc-100 pb-2 mb-3">
            <Key className="h-4 w-4 text-emerald-600" /> 动画插值时间轴 (Timeline)
          </span>

          {/* Timeline and keyframes list */}
          <div className="space-y-4">
            <div className="bg-zinc-50 border border-zinc-200 p-3 rounded flex flex-col items-center gap-3 shadow-inner">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsPlaying(!isPlaying)}
                  className={`p-1.5 rounded-full cursor-pointer transition-colors ${
                    isPlaying ? 'bg-indigo-600 text-white hover:bg-indigo-505 shadow-sm' : 'bg-zinc-200 text-zinc-700 hover:bg-zinc-300'
                  }`}
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </button>
                <div className="font-mono text-xs text-zinc-800 font-semibold bg-white px-2 py-0.5 border border-zinc-200 rounded shadow-xs">
                  Frame {currentFrame} / 60
                </div>
              </div>

              {/* Slider timeline tracker */}
              <input
                type="range"
                min="0"
                max="60"
                value={currentFrame}
                onChange={(e) => {
                  if (isPlaying) setIsPlaying(false);
                  setCurrentFrame(parseInt(e.target.value));
                }}
                className="w-full h-1.5 bg-zinc-200 accent-blue-600 rounded cursor-pointer"
              />

              {/* Keyframes marks overlay guide */}
              <div className="w-full flex justify-between px-1 text-[8px] text-zinc-400 font-mono relative pt-1 border-t border-zinc-200">
                <span>0</span>
                <span>15</span>
                <span>30</span>
                <span>45</span>
                <span>60</span>

                {/* Show dot marks indicating keyframe position */}
                {state.keyframes.map((kf, i) => (
                  <div 
                    key={i} 
                    className="absolute w-1.5 h-1.5 bg-amber-500 rounded-full border border-white"
                    style={{ left: `${(kf.frame / 60) * 88 + 4}%`, top: '-4.3px' }}
                    title={`Keyframe at frame ${kf.frame}`}
                  />
                ))}
              </div>
            </div>

            {/* Frame actions */}
            <div className="flex gap-2">
              <button
                onClick={saveKeyframe}
                className="flex-1 py-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[10px] text-amber-800 hover:text-amber-900 rounded flex items-center justify-center gap-1 transition-all cursor-pointer font-semibold shadow-xs"
              >
                <Plus className="h-3.5 w-3.5" /> 设为关键帧
              </button>
              <button
                onClick={clearKeyframe}
                className="py-1.5 px-3 bg-red-50 hover:bg-red-100 border border-red-200 text-red-650 hover:text-red-800 rounded flex items-center justify-center transition-all cursor-pointer shadow-xs"
                title="删除当前帧关键点"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div className="bg-zinc-50 p-2.5 border border-zinc-150 rounded text-[10px] leading-relaxed text-zinc-650 font-sans shadow-xs">
          <span className="text-amber-700 block font-semibold mb-0.5">🌟 关键点列表:</span>
          {state.keyframes.map(kf => `F_${kf.frame}`).join(', ') || '暂无'}
        </div>
      </div>
    </div>
  );
}
