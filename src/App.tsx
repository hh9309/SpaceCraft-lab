import React, { useState } from 'react';
import { 
  Rotate3d, 
  Grid3X3, 
  Video, 
  Layers, 
  Sparkles, 
  Cpu, 
  BookOpen, 
  Terminal, 
  HelpCircle,
  Hash
} from 'lucide-react';
import { ActiveTab, WorkspaceState, BoneJoint } from './types';

// Import subcomponents
import RotationUniverse from './components/RotationUniverse';
import HomogeneousSpace from './components/HomogeneousSpace';
import OpenGLMatrixPipeline from './components/OpenGLMatrixPipeline';
import SkeletonAnimationStudio from './components/SkeletonAnimationStudio';
import AISpatialTutor from './components/AISpatialTutor';
import KnowledgeGuidePanel from './components/KnowledgeGuidePanel';
import AIDiagnosticHub from './components/AIDiagnosticHub';

const initialBones: BoneJoint[] = [
  { id: "b1", name: "Spine Base (底骨骼)", parentId: null, length: 50, baseAngle: 0, angle: 0, weight: 1.0 },
  { id: "b2", name: "Middle Spine (中关节)", parentId: "b1", length: 45, baseAngle: 0, angle: 25, weight: 0.71 },
  { id: "b3", name: "Wing Tip (翼手关节)", parentId: "b2", length: 35, baseAngle: 0, angle: 15, weight: 0.38 }
];

export default function App() {
  const [viewMode, setViewMode] = useState<'knowledge' | 'lab' | 'ai'>('lab');
  const [chatPrompt, setChatPrompt] = useState<string | null>(null);

  const [state, setState] = useState<WorkspaceState>({
    activeTab: 'rotation',
    // 1. Rotation Universe Init
    eulerX: 18,
    eulerY: 35,
    eulerZ: -12,
    rotationOrder: 'XYZ',
    lockMode: false,

    // 2. Homogeneous Init
    coordSpace: '4D_Homogeneous',
    tx: 0.2,
    ty: -0.15,
    tz: 0,
    tw: 1.0,
    affineSkew: 0.0,

    // 3. OpenGL Pipeline Init
    cameraX: 1.2,
    cameraY: 0.8,
    cameraZ: 2.8,
    fov: 60,
    near: 0.5,
    far: 5.0,
    modelScale: 1.0,
    modelRotY: 30,

    // 4. Skeleton Init
    bones: initialBones,
    currentFrame: 0,
    isPlaying: false,
    keyframes: []
  });

  const setActiveTab = (tab: ActiveTab) => {
    setState(s => ({ ...s, activeTab: tab }));
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-800 flex flex-col font-sans relative antialiased leading-relaxed">
      {/* Elegant Radial Dot Overlay Background */}
      <div className="absolute inset-0 bg-[radial-gradient(#E4E4E7_1px,transparent_1px)] [background-size:32px_32px] opacity-70 pointer-events-none" />

      {/* Modern Bright Header */}
      <header className="relative z-10 bg-white border-b border-zinc-200 px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 w-8 h-8 rounded flex items-center justify-center font-bold text-white shadow-sm shrink-0">
            SC
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-zinc-900">
                SpaceCraft <span className="text-blue-600">3D</span>
              </h1>
              <span className="px-2 py-0.5 bg-zinc-100 text-[9px] uppercase tracking-wide text-zinc-600 font-mono font-medium rounded">
                v0.8.2-lab
              </span>
            </div>
            <p className="text-[10px] text-zinc-500 font-sans tracking-wide">
              3D 空间几何与图形计算实验室 · 融合万向锁、齐次坐标、MVP流水线及骨骼蒙皮
            </p>
          </div>
        </div>

        {/* Dynamic Slice Segments Control "知识导引/实验指南/级联顺序沙盒" (Requested) */}
        <div className="flex bg-zinc-100 p-1 border border-zinc-200 rounded-lg shadow-inner gap-1 select-none shrink-0">
          <button
            onClick={() => setViewMode('knowledge')}
            className={`px-3.5 py-1.5 rounded-md text-[11px] font-semibold tracking-wider transition-all duration-200 flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'knowledge'
                ? 'bg-white text-zinc-900 border border-zinc-200 shadow-xs font-bold'
                : 'text-zinc-650 hover:bg-white/45 hover:text-zinc-900 border border-transparent'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 text-blue-600" />
            知识导引
          </button>
          <button
            onClick={() => setViewMode('lab')}
            className={`px-3.5 py-1.5 rounded-md text-[11px] font-semibold tracking-wider transition-all duration-200 flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'lab'
                ? 'bg-white text-zinc-900 border border-zinc-200 shadow-xs font-bold'
                : 'text-zinc-650 hover:bg-white/45 hover:text-zinc-900 border border-transparent'
            }`}
          >
            <Cpu className="h-3.5 w-3.5 text-indigo-650" />
            实验指南
          </button>
          <button
            onClick={() => setViewMode('ai')}
            className={`px-3.5 py-1.5 rounded-md text-[11px] font-semibold tracking-wider transition-all duration-200 flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'ai'
                ? 'bg-white text-zinc-900 border border-zinc-200 shadow-xs font-bold'
                : 'text-zinc-650 hover:bg-white/45 hover:text-zinc-900 border border-transparent'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-emerald-650 animate-pulse" />
            级联顺序沙盒
          </button>
        </div>

        {/* Real-time parameters monitoring with crisp light details */}
        <div className="hidden lg:flex items-center gap-6 text-[10px] font-mono bg-zinc-50 px-4 py-2 border border-zinc-200 rounded-lg">
          <div className="flex items-center gap-1.5 border-r border-zinc-200 pr-4">
            <span className="text-zinc-400">模块:</span>
            <span className="text-blue-600 font-semibold">{state.activeTab === 'rotation' ? '旋转宇宙' : state.activeTab === 'homogeneous' ? '齐次空间' : state.activeTab === 'pipeline' ? '图形流水线' : '骨骼动画'}</span>
          </div>
          <div className="flex items-center gap-1.5 border-r border-zinc-200 pr-4">
            <span className="text-zinc-400">欧拉角:</span>
            <span className="text-emerald-600 font-semibold">{state.eulerX}°, {state.eulerY}°, {state.eulerZ}°</span>
          </div>
          <div className="flex items-center gap-1.5 pr-1">
            <span className="text-zinc-400">齐次分量 W:</span>
            <span className="text-amber-600 font-semibold">{state.tw.toFixed(3)}</span>
          </div>
        </div>
      </header>

      {/* Main Workspace Frame Column */}
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 overflow-hidden h-full max-w-[1920px] w-full mx-auto">
        {/* Left Interactive Module (8 Cols) */}
        <main className="xl:col-span-8 flex flex-col border-r border-zinc-200 overflow-hidden relative bg-white">
          
          {/* Tabs header selector line */}
          <div className="bg-zinc-50/80 p-2.5 px-4 border-b border-zinc-200 flex flex-wrap gap-2 items-center">
            <button
              onClick={() => setActiveTab('rotation')}
              className={`px-4 py-1.5 rounded text-xs font-medium tracking-wide transition-all flex items-center gap-2 font-sans cursor-pointer ${
                state.activeTab === 'rotation'
                  ? 'bg-white text-zinc-950 border border-zinc-300 shadow-xs font-semibold'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 border border-transparent'
              }`}
            >
              <Rotate3d className="h-3.5 w-3.5 text-blue-600" /> 旋转宇宙 {viewMode === 'knowledge' ? '导引' : '实验'}
            </button>
            <button
              onClick={() => setActiveTab('homogeneous')}
              className={`px-4 py-1.5 rounded text-xs font-medium tracking-wide transition-all flex items-center gap-2 font-sans cursor-pointer ${
                state.activeTab === 'homogeneous'
                  ? 'bg-white text-zinc-950 border border-zinc-300 shadow-xs font-semibold'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 border border-transparent'
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5 text-indigo-600" /> 齐次空间 {viewMode === 'knowledge' ? '导引' : '实验'}
            </button>
            <button
              onClick={() => setActiveTab('pipeline')}
              className={`px-4 py-1.5 rounded text-xs font-medium tracking-wide transition-all flex items-center gap-2 font-sans cursor-pointer ${
                state.activeTab === 'pipeline'
                  ? 'bg-white text-zinc-950 border border-zinc-300 shadow-xs font-semibold'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 border border-transparent'
              }`}
            >
              <Video className="h-3.5 w-3.5 text-emerald-600" /> 图形流水线 {viewMode === 'knowledge' ? '导引' : '实验'}
            </button>
            <button
              onClick={() => setActiveTab('skeleton')}
              className={`px-4 py-1.5 rounded text-xs font-medium tracking-wide transition-all flex items-center gap-2 font-sans cursor-pointer ${
                state.activeTab === 'skeleton'
                  ? 'bg-white text-zinc-950 border border-zinc-300 shadow-xs font-semibold'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 border border-transparent'
              }`}
            >
              <Layers className="h-3.5 w-3.5 text-amber-600" /> 骨骼动画 {viewMode === 'knowledge' ? '导引' : '实验'}
            </button>
          </div>

          {/* Module Inner Render Column */}
          <div className="flex-1 overflow-y-auto bg-zinc-50/35">
            {viewMode === 'knowledge' && (
              <KnowledgeGuidePanel activeTab={state.activeTab} />
            )}

            {viewMode === 'lab' && (
              <>
                {state.activeTab === 'rotation' && (
                  <RotationUniverse state={state} onChange={setState} />
                )}
                {state.activeTab === 'homogeneous' && (
                  <HomogeneousSpace state={state} onChange={setState} />
                )}
                {state.activeTab === 'pipeline' && (
                  <OpenGLMatrixPipeline state={state} onChange={setState} />
                )}
                {state.activeTab === 'skeleton' && (
                  <SkeletonAnimationStudio state={state} onChange={setState} />
                )}
              </>
            )}

            {viewMode === 'ai' && (
              <AIDiagnosticHub state={state} onSendMessage={(text) => setChatPrompt(text)} />
            )}
          </div>
        </main>

        {/* Right Smart Assistant Tutor Side Column (4 Cols) */}
        <section className="xl:col-span-4 h-[600px] xl:h-[calc(111vh-150px)] min-h-[500px] text-xs">
          <AISpatialTutor 
            workspaceState={state} 
            promptTrigger={chatPrompt}
            onPromptProcessed={() => setChatPrompt(null)}
          />
        </section>
      </div>

      {/* Minimal Footer obeying Structural Honesty */}
      <footer className="bg-white border-t border-zinc-200 px-6 py-3 text-[10px] text-zinc-500 font-sans flex flex-col sm:flex-row justify-between items-center gap-2 z-10 leading-none">
        <span>SpaceCraft 3D AI 空间计算实验室 · 辅助图形及矩阵学推导</span>
        <span>SpaceCraft 3D © 2026</span>
      </footer>
    </div>
  );
}
