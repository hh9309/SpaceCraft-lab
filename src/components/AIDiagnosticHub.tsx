import React, { useState, useEffect, useRef } from 'react';
import { 
  Shuffle, 
  RotateCw, 
  Play, 
  Pause, 
  Layers, 
  Sliders, 
  CheckCircle, 
  AlertTriangle, 
  HelpCircle, 
  Repeat, 
  Compass, 
  Tv, 
  Maximize2,
  FileCode,
  Sparkles
} from 'lucide-react';
import { WorkspaceState } from '../types';
import { 
  identity4x4, 
  multiply4x4, 
  translation4x4, 
  scale4x4, 
  rotationX4x4, 
  rotationY4x4, 
  rotationZ4x4, 
  createViewMatrix, 
  createPerspectiveMatrix, 
  transformPoint, 
  createInteractiveShipMesh, 
  createCubeMesh, 
  Vector3D,
  Matrix4
} from '../mathUtils';

interface AIDiagnosticHubProps {
  state: WorkspaceState;
  onSendMessage: (text: string) => void;
}

export default function AIDiagnosticHub({ state, onSendMessage }: AIDiagnosticHubProps) {
  // Mode switcher: 'trs' (Translation, Rotation, Scale) or 'mvp' (Model, View, Projection)
  const [sandboxMode, setSandboxMode] = useState<'trs' | 'mvp'>('trs');
  
  // Interactive ordering states
  const [trsOrder, setTrsOrder] = useState<string[]>(['T', 'R', 'S']);
  const [mvpOrder, setMvpOrder] = useState<string[]>(['P', 'V', 'M']);
  
  // Animation play states
  const [isAnimated, setIsAnimated] = useState(true);
  const [animSpeed, setAnimSpeed] = useState(1);
  const [angle, setAngle] = useState(0);
  const [modelType, setModelType] = useState<'ship' | 'cube'>('ship');

  // Custom adjustable parameters
  const [tx, setTx] = useState(1.8);
  const [ty, setTy] = useState(1.2);
  const [scaleVal, setScaleVal] = useState(1.0);

  // Animation Frame loop handler
  useEffect(() => {
    let frameId: number;
    const update = () => {
      if (isAnimated) {
        setAngle(prev => (prev + animSpeed * 1.5) % 360);
      }
      frameId = requestAnimationFrame(update);
    };
    frameId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frameId);
  }, [isAnimated, animSpeed]);

  // Swapping elements in an order list
  const swapElements = (mode: 'trs' | 'mvp', idx1: number, idx2: number) => {
    if (idx1 < 0 || idx1 >= 3 || idx2 < 0 || idx2 >= 3) return;
    if (mode === 'trs') {
      const copy = [...trsOrder];
      const temp = copy[idx1];
      copy[idx1] = copy[idx2];
      copy[idx2] = temp;
      setTrsOrder(copy);
    } else {
      const copy = [...mvpOrder];
      const temp = copy[idx1];
      copy[idx1] = copy[idx2];
      copy[idx2] = temp;
      setMvpOrder(copy);
    }
  };

  // Helper compose functions for TRS matrix
  // Standard standard matrix multiplication logic matches column vector notation v' = M * v
  // Therefore, a chain ordered ['T', 'R', 'S'] parses to M = T * R * S
  const composeTRSMatrix = (order: string[], theta: number, sx: number, sy: number) => {
    let result = identity4x4();
    
    // Create base transformation matrices
    const T = translation4x4(tx, ty, 0);
    // Combine Y rotation with a slight X tilt to enrich perspective depth
    const rxTmp = rotationX4x4(15);
    const ryTmp = rotationY4x4(theta);
    const R = multiply4x4(ryTmp, rxTmp); 
    const S = scale4x4(scaleVal, scaleVal, scaleVal);

    for (const token of order) {
      if (token === 'T') result = multiply4x4(result, T);
      else if (token === 'R') result = multiply4x4(result, R);
      else if (token === 'S') result = multiply4x4(result, S);
    }
    return result;
  };

  // Compose MVP Pipeline Matrix
  const composeMVPMatrix = (order: string[], theta: number) => {
    let result = identity4x4();
    
    // Construct standard parameters matching the lab
    // 1. Model matrix (standard original order T * R * S)
    const T = translation4x4(0, 0.2, 0); // slight upright centering
    const R = rotationY4x4(theta);
    const S = scale4x4(1.0, 1.0, 1.0);
    const M = multiply4x4(T, multiply4x4(R, S));

    // 2. View Matrix (Looking slightly down at origin from distance 3.8)
    const V = createViewMatrix(1.5, 1.8, 3.8);

    // 3. Perspective Matrix
    const P = createPerspectiveMatrix(45, 1.3, 0.1, 10.0);

    for (const token of order) {
      if (token === 'P') result = multiply4x4(result, P);
      else if (token === 'V') result = multiply4x4(result, V);
      else if (token === 'M') result = multiply4x4(result, M);
    }
    return result;
  };

  // Compute 3D centroid coordinates of model history to trace path trail
  const getTrailPositions = () => {
    const steps = 90;
    const trailPoints: { x: number; y: number }[] = [];
    const originPt = { x: 0, y: 0, z: 0 };

    for (let i = 0; i <= steps; i++) {
      const tAngle = (i / steps) * 360;
      
      let transformM: Matrix4;
      if (sandboxMode === 'trs') {
        transformM = composeTRSMatrix(trsOrder, tAngle, scaleVal, scaleVal);
        const transformed = transformPoint(originPt, transformM);
        
        // Orthographic viewport mapping
        const screenX = 175 + transformed.x * 45;
        const screenY = 125 - transformed.y * 45;
        trailPoints.push({ x: screenX, y: screenY });
      } else {
        // For MVP, look at how the model origin transforms around
        transformM = composeMVPMatrix(mvpOrder, tAngle);
        const transformed = transformPoint(originPt, transformM);
        
        const wDiv = (transformed.w !== undefined && transformed.w !== 0) ? transformed.w : 1.0;
        const ndcX = transformed.x / wDiv;
        const ndcY = transformed.y / wDiv;
        
        const screenX = 175 + ndcX * 100;
        const screenY = 125 - ndcY * 100;
        trailPoints.push({ x: screenX, y: screenY });
      }
    }
    return trailPoints;
  };

  const trailPath = getTrailPositions();

  // Active matrices calculated in real time
  const currentTRSMatrix = composeTRSMatrix(trsOrder, angle, scaleVal, scaleVal);
  const currentMVPMatrix = composeMVPMatrix(mvpOrder, angle);
  const activeComposedMatrix = sandboxMode === 'trs' ? currentTRSMatrix : currentMVPMatrix;

  // Retrieve active vertex mesh
  const activeMesh = modelType === 'ship' ? createInteractiveShipMesh() : createCubeMesh();

  // Draw 3D wireframe mesh onto viewport after transformations
  const renderMeshVectors = () => {
    // Standard pipeline projection helper
    return activeMesh.vertices.map((v, idx) => {
      let transformed: Vector3D;
      
      if (sandboxMode === 'trs') {
        // TRS Mode: manual screen projection in local units
        transformed = transformPoint(v, currentTRSMatrix);
        return {
          idx,
          x: 175 + transformed.x * 45,
          y: 125 - transformed.y * 45,
          z: transformed.z
        };
      } else {
        // MVP Pipeline Mode: use composed order
        transformed = transformPoint(v, currentMVPMatrix);
        const wDiv = (transformed.w !== undefined && transformed.w !== 0) ? transformed.w : 1.0;
        const ndcX = transformed.x / wDiv;
        const ndcY = transformed.y / wDiv;
        
        return {
          idx,
          x: 175 + ndcX * 100,
          y: 125 - ndcY * 100,
          z: transformed.z / wDiv
        };
      }
    });
  };

  const projectedNodes = renderMeshVectors();

  // Compose direct explanations based on multiplication chain
  const renderChainExplain = () => {
    if (sandboxMode === 'trs') {
      const textOrder = trsOrder.join(' × ');
      const isStandard = trsOrder[0] === 'T' && trsOrder[1] === 'R' && trsOrder[2] === 'S';
      const isReversedOrbit = trsOrder[0] === 'R' && trsOrder[1] === 'T'; // ROTATE after TRANSLATION

      if (isStandard) {
        return {
          status: 'success',
          title: '标准仿射级联顺序 (T × R × S)',
          desc: '这是经典的三维渲染管线默认顺序：先缩放 (S) 确保尺寸正常，其次旋转 (R) 使物体局部朝向自转，最后平移 (T) 配送至世界空间中指定的点。轨迹中心完全闭合且原地静止。',
          accent: 'border-emerald-200 bg-emerald-50/50 text-emerald-800'
        };
      } else if (isReversedOrbit) {
        return {
          status: 'warning',
          title: '绕行星公转锁链状态 (R × T × ...) ',
          desc: '捕获到「公转状态」：由于平移 (T) 作用在旋转 (R) 之前，物体先被拉开偏离了原点；接下来的旋转在乘以原点矩阵时，就像一根极长的系绳卷起物体绕着大本营 (0,0) 作行星轨道式的超级大公转！',
          accent: 'border-blue-200 bg-blue-50/50 text-blue-800 animate-pulse'
        };
      } else {
        return {
          status: 'info',
          title: `自定义 TRS 级联 (${textOrder})`,
          desc: `非经典的相乘链积：缩放和平移的位置颠倒会造成缩放动作连同平移偏移值一同放大 ${scaleVal.toFixed(1)} 倍！验证了矩阵无法简单左右交换相加的几何刚性规律。`,
          accent: 'border-amber-200 bg-amber-50/50 text-amber-800'
        };
      }
    } else {
      const isCorrectMVP = mvpOrder[0] === 'P' && mvpOrder[1] === 'V' && mvpOrder[2] === 'M';
      if (isCorrectMVP) {
        return {
          status: 'success',
          title: 'GPU 标准裁剪级联 (P × V × M)',
          desc: '经典的 CPU 发起次序：顶点首先接受模型变换 (M) 生成世界空间位置，随后被相机视野 (V) 收纳到观察坐标，最终由透视投影矩阵 (P) 赋予近大远小的 3D 纵深。三角形呈现得完美无缺。',
          accent: 'border-emerald-200 bg-emerald-50/50 text-emerald-800'
        };
      } else {
        return {
          status: 'danger',
          title: '毁坏的投影顺序 (顺序错乱)',
          desc: '矩阵级联乘积错乱！将投影矩阵 (P) 搁在模型或视图内部优先乘，意味着透视变换在模型位移前就进行了，使得非线性的 W 轴除分母遭受二次偏移。导致画面坍塌成平面、拉长、或者彻底飞离视口！',
          accent: 'border-rose-200 bg-rose-50/50 text-rose-800 animate-pulse'
        };
      }
    }
  };

  const dynamicExplain = renderChainExplain();

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full pb-20 scrollbar-none font-sans">
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-zinc-200 pb-4 gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-50 border border-indigo-200 text-indigo-600 rounded-lg shadow-sm">
            <Shuffle className="h-6 w-6 animate-spin" style={{ animationDuration: '6s' }} />
          </div>
          <div>
            <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
              矩阵级联顺序沙盒
              <span className="text-[9px] bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-semibold font-mono tracking-wide">
                Playground
              </span>
            </h2>
            <p className="text-xs text-zinc-500">
              通过改变 4x4 矩阵的链式乘法顺序，完美攻克「矩阵乘法不满足交换律 (A×B ≠ B×A)」的经典盲区
            </p>
          </div>
        </div>
        
        {/* Play control line */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsAnimated(!isAnimated)}
            className={`p-1.5 rounded border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${
              isAnimated 
                ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100' 
                : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            {isAnimated ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isAnimated ? '暂停动画' : '播放旋转'}
          </button>
          
          <button
            onClick={() => {
              setAngle(0);
              setTx(1.8);
              setTy(1.2);
              setScaleVal(1.0);
              if (sandboxMode === 'trs') {
                setTrsOrder(['T', 'R', 'S']);
              } else {
                setMvpOrder(['P', 'V', 'M']);
              }
            }}
            className="p-1.5 bg-white border border-zinc-200 text-zinc-650 hover:text-zinc-900 rounded text-xs flex items-center gap-1 cursor-pointer"
            title="复位默认设定"
          >
            <RotateCw className="h-3.5 w-3.5" />
            重置
          </button>
        </div>
      </div>

      {/* Main Mode Segment Navigator */}
      <div className="grid grid-cols-2 bg-zinc-100 p-1 rounded-lg border border-zinc-200 shadow-inner">
        <button
          onClick={() => {
            setSandboxMode('trs');
            setAngle(0);
          }}
          className={`py-2 text-xs font-bold rounded-md flex items-center justify-center gap-2 transition-all cursor-pointer ${
            sandboxMode === 'trs'
              ? 'bg-white text-zinc-900 border border-zinc-200 shadow-xs'
              : 'text-zinc-500 hover:text-zinc-900'
          }`}
        >
          <Sliders className="h-3.5 w-3.5 text-blue-600" />
          Ⅰ - Model矩阵合成级联 (TRS)
        </button>
        <button
          onClick={() => {
            setSandboxMode('mvp');
            setAngle(0);
          }}
          className={`py-2 text-xs font-bold rounded-md flex items-center justify-center gap-2 transition-all cursor-pointer ${
            sandboxMode === 'mvp'
              ? 'bg-white text-zinc-900 border border-zinc-200 shadow-xs'
              : 'text-zinc-500 hover:text-zinc-900'
          }`}
        >
          <Tv className="h-3.5 w-3.5 text-emerald-600" />
          Ⅱ - GPU管线裁剪级联 (MVP)
        </button>
      </div>

      {/* Grid: Columns of Blocks & Viewport */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left Side (5 Cols): Formula Builder and Parameters */}
        <div className="lg:col-span-5 space-y-4">
          
          {/* Draggable-like Reorderable Blocks Cards */}
          <div className="bg-white border border-zinc-200 rounded-xl p-4 space-y-3.5 shadow-xs">
            <div className="flex justify-between items-center border-b border-zinc-100 pb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-700 flex items-center gap-1.5">
                🧱 乘算积木级联链 (右向左运算)
              </span>
              <span className="text-[9px] text-zinc-400 font-medium">点击箭头平移排序</span>
            </div>

            {/* Sequence block lists */}
            <div className="flex items-center justify-center gap-2 py-1 select-none">
              {(sandboxMode === 'trs' ? trsOrder : mvpOrder).map((block, idx) => {
                let colorClasses = 'bg-zinc-100 border-zinc-300 text-zinc-800';
                let fullName = 'Unknown';
                
                if (block === 'T') {
                  colorClasses = 'bg-rose-50 border-rose-200 text-rose-800 hover:bg-rose-100/50';
                  fullName = 'T平移 Translation';
                } else if (block === 'R') {
                  colorClasses = 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100/50';
                  fullName = 'R旋转 Rotation';
                } else if (block === 'S') {
                  colorClasses = 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100/50';
                  fullName = 'S缩放 Scale';
                } else if (block === 'M') {
                  colorClasses = 'bg-indigo-50 border-indigo-200 text-indigo-800 hover:bg-indigo-100/50';
                  fullName = 'M模型 Model';
                } else if (block === 'V') {
                  colorClasses = 'bg-teal-50 border-teal-200 text-teal-800 hover:bg-teal-100/50';
                  fullName = 'V观察 View';
                } else if (block === 'P') {
                  colorClasses = 'bg-purple-50 border-purple-200 text-purple-800 hover:bg-purple-100/50';
                  fullName = 'P投影 Projection';
                }

                return (
                  <React.Fragment key={block}>
                    <div className={`flex-1 border p-2.5 rounded-lg flex flex-col items-center justify-between shadow-xs transition-all ${colorClasses}`}>
                      <span className="text-center text-[10px] font-bold uppercase mb-1.5">{fullName}</span>
                      
                      <div className="flex items-center gap-3">
                        {/* Go Left */}
                        <button
                          disabled={idx === 0}
                          onClick={() => swapElements(sandboxMode, idx, idx - 1)}
                          className={`p-1 rounded cursor-pointer border ${
                            idx === 0 
                              ? 'text-zinc-300 border-transparent cursor-not-allowed' 
                              : 'text-zinc-600 bg-white border-zinc-200 hover:bg-zinc-150'
                          }`}
                          title="往前排"
                        >
                          ←
                        </button>

                        <span className="font-mono text-base font-extrabold">{block}</span>

                        {/* Go Right */}
                        <button
                          disabled={idx === 2}
                          onClick={() => swapElements(sandboxMode, idx, idx + 1)}
                          className={`p-1 rounded cursor-pointer border ${
                            idx === 2 
                              ? 'text-zinc-300 border-transparent cursor-not-allowed' 
                              : 'text-zinc-600 bg-white border-zinc-200 hover:bg-zinc-150'
                          }`}
                          title="往后移"
                        >
                          →
                        </button>
                      </div>
                    </div>
                    {idx < 2 && <span className="text-zinc-400 font-bold text-center select-none">×</span>}
                  </React.Fragment>
                );
              })}
            </div>

            {/* Matrix multiplication expression string */}
            <div className="bg-zinc-50 border border-zinc-150 rounded-lg p-2.5 text-center flex flex-col justify-center gap-1">
              <span className="text-[9px] text-zinc-400 uppercase font-mono tracking-wider">实时渲染数学级联矩阵序列 (GLSL Expression)</span>
              <div className="font-mono text-zinc-800 text-xs font-semibold">
                v_transformed = <span className="text-indigo-600 font-bold">
                  {(sandboxMode === 'trs' ? trsOrder : mvpOrder).join(' × ')}
                </span> × v_in
              </div>
            </div>

            {/* Predefined sandbox order templates presets */}
            <div className="space-y-1.5 pt-1">
              <span className="block text-[10px] text-zinc-400 font-semibold uppercase">⚡ 特性演示一键组合 (Presets)</span>
              <div className="grid grid-cols-2 gap-2">
                {sandboxMode === 'trs' ? (
                  <>
                    <button
                      onClick={() => setTrsOrder(['T', 'R', 'S'])}
                      className={`text-left p-1.5 rounded border text-[10.5px] transition-all flex items-center justify-between cursor-pointer ${
                        trsOrder[0] === 'T' && trsOrder[1] === 'R'
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 font-bold'
                          : 'border-zinc-200 bg-white text-zinc-650 hover:bg-zinc-50'
                      }`}
                    >
                      <span>💫 T×R×S (原地自转)</span>
                      <CheckCircle className="h-3 w-3 opacity-70" />
                    </button>
                    <button
                      onClick={() => setTrsOrder(['R', 'T', 'S'])}
                      className={`text-left p-1.5 rounded border text-[10.5px] transition-all flex items-center justify-between cursor-pointer ${
                        trsOrder[0] === 'R' && trsOrder[1] === 'T'
                          ? 'border-blue-300 bg-blue-50 text-blue-800 font-bold'
                          : 'border-zinc-200 bg-white text-zinc-650 hover:bg-zinc-50'
                      }`}
                    >
                      <span>🌀 R×T×S (环原点公转)</span>
                      <CheckCircle className="h-3 w-3 opacity-70" />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => setMvpOrder(['P', 'V', 'M'])}
                      className={`text-left p-1.5 rounded border text-[10.5px] transition-all flex items-center justify-between cursor-pointer ${
                        mvpOrder[0] === 'P' && mvpOrder[1] === 'V' && mvpOrder[2] === 'M'
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 font-bold'
                          : 'border-zinc-200 bg-white text-zinc-650 hover:bg-zinc-50'
                      }`}
                    >
                      <span>✅ P×V×M (标准视野)</span>
                      <CheckCircle className="h-3 w-3 opacity-70" />
                    </button>
                    <button
                      onClick={() => setMvpOrder(['M', 'V', 'P'])}
                      className={`text-left p-1.5 rounded border text-[10.5px] transition-all flex items-center justify-between cursor-pointer ${
                        mvpOrder[0] === 'M' && mvpOrder[1] === 'V' && mvpOrder[2] === 'P'
                          ? 'border-rose-300 bg-rose-50 text-rose-800 font-bold'
                          : 'border-zinc-200 bg-white text-zinc-650 hover:bg-zinc-50'
                      }`}
                    >
                      <span>❌ M×V×P (透视大坍塌)</span>
                      <CheckCircle className="h-3 w-3 opacity-70" />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Parameters Sliders, only in Model matrix mode for maximum clarity */}
          <div className="bg-white border border-zinc-200 rounded-xl p-4 shadow-xs space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-700 flex items-center gap-1 border-b border-zinc-100 pb-2">
              <Sliders className="h-4 w-4 text-zinc-400" />
              调整局部变换因子 (Transformation Factors)
            </h3>

            {sandboxMode === 'trs' ? (
              <div className="space-y-2 text-[10.5px]">
                {/* tx slider */}
                <div className="space-y-1">
                  <div className="flex justify-between font-mono">
                    <span className="text-zinc-600 font-medium">平移偏置tx (Model Translation X)</span>
                    <span className="text-indigo-600 font-bold">{tx.toFixed(1)}r</span>
                  </div>
                  <input
                    type="range"
                    min="-3.0"
                    max="3.0"
                    step="0.1"
                    value={tx}
                    onChange={(e) => setTx(parseFloat(e.target.value))}
                    className="w-full h-1 bg-zinc-200 rounded-lg cursor-pointer accent-indigo-650"
                  />
                </div>

                {/* ty slider */}
                <div className="space-y-1">
                  <div className="flex justify-between font-mono">
                    <span className="text-zinc-600 font-medium">平移偏置ty (Model Translation Y)</span>
                    <span className="text-indigo-600 font-bold">{ty.toFixed(1)}r</span>
                  </div>
                  <input
                    type="range"
                    min="-3.0"
                    max="3.0"
                    step="0.1"
                    value={ty}
                    onChange={(e) => setTy(parseFloat(e.target.value))}
                    className="w-full h-1 bg-zinc-200 rounded-lg cursor-pointer accent-indigo-650"
                  />
                </div>

                {/* scale slider */}
                <div className="space-y-1">
                  <div className="flex justify-between font-mono">
                    <span className="text-zinc-600 font-medium">缩放因子S (Model Scale factor)</span>
                    <span className="text-indigo-600 font-bold">{scaleVal.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="1.8"
                    step="0.1"
                    value={scaleVal}
                    onChange={(e) => setScaleVal(parseFloat(e.target.value))}
                    className="w-full h-1 bg-zinc-200 rounded-lg cursor-pointer accent-indigo-650"
                  />
                </div>
              </div>
            ) : (
              <div className="text-[11px] leading-relaxed text-zinc-500 space-y-2">
                <p>
                  <strong>GPU裁剪体状态下：</strong>平移与旋转角度固定。主要展示通过调和 Model, View, Projection 的前后乘法关系。
                </p>
                <div className="bg-zinc-50 p-2 border border-zinc-150 rounded text-[9.5px] font-mono whitespace-nowrap">
                  Camera: eye(1.5, 1.8, 3.8) | Target(0,0,0)
                </div>
              </div>
            )}
            
            {/* Model switch controls */}
            <div className="flex gap-4 border-t border-zinc-100 pt-3 text-[11px]">
              <span className="text-zinc-500 font-medium flex items-center">观测三维实体:</span>
              <label className="flex items-center gap-1.5 font-medium cursor-pointer">
                <input
                  type="radio"
                  name="sandboxModelType"
                  checked={modelType === 'ship'}
                  onChange={() => setModelType('ship')}
                  className="rounded text-indigo-650 focus:ring-indigo-500"
                />
                经典战机 (Ship)
              </label>
              <label className="flex items-center gap-1.5 font-medium cursor-pointer">
                <input
                  type="radio"
                  name="sandboxModelType"
                  checked={modelType === 'cube'}
                  onChange={() => setModelType('cube')}
                  className="rounded text-indigo-650 focus:ring-indigo-500"
                />
                六面体 (Cube)
              </label>
            </div>
          </div>

        </div>

        {/* Right Side (7 Cols): SVGs Viewport and Educational diagnostics */}
        <div className="lg:col-span-7 space-y-4">
          
          {/* Main Visualizer Stage */}
          <div className="bg-zinc-950 rounded-xl border border-zinc-800 p-4 relative overflow-hidden flex flex-col items-center">
            
            {/* Viewport heading detail info */}
            <div className="w-full flex justify-between items-center text-[9px] font-mono text-zinc-400 border-b border-zinc-800 pb-2 mb-3">
              <span>🖥️ 空间级联轨迹监视器 (3D VIEWPORT)</span>
              <span className="text-amber-500 font-bold animated-pulse">
                {isAnimated ? `ROTATION ACTION: ${Math.round(angle)}°` : 'PAUSED'}
              </span>
            </div>

            {/* SVG Renderer */}
            <svg 
              width="350" 
              height="250" 
              viewBox="0 0 350 250" 
              className="bg-zinc-900 border border-zinc-800 rounded-lg shadow-inner overflow-visible relative select-none"
            >
              {/* Back ambient grids */}
              <defs>
                <pattern id="sandboxGridPattern" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(255, 255, 255, 0.04)" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#sandboxGridPattern)" rx="6" />

              {/* Draw main spatial global axes */}
              {/* X Axes (Red) */}
              <line x1="25" y1="125" x2="325" y2="125" stroke="rgba(239, 68, 68, 0.35)" strokeWidth="1" strokeDasharray="3 3"/>
              {/* Y Axes (Green) */}
              <line x1="175" y1="20" x2="175" y2="230" stroke="rgba(16, 185, 129, 0.35)" strokeWidth="1" strokeDasharray="3 3"/>
              
              <text x="315" y="120" fill="rgba(239, 68, 68, 0.7)" className="font-mono text-[8px] font-bold">X</text>
              <text x="180" y="32" fill="rgba(16, 185, 129, 0.7)" className="font-mono text-[8px] font-bold">Y</text>
              
              {/* Center point indicator (global Origin) */}
              <circle cx="175" cy="125" r="4.5" fill="#f43f5e" stroke="#fff" strokeWidth="1.2" />
              <text x="183" y="133" fill="#fff" className="font-sans text-[7.5px] font-bold opacity-75">Global Origin (0,0)</text>

              {/* Glowing continuous orbit path trail line */}
              {trailPath.length > 1 && (
                <path
                  d={`M ${trailPath.map(p => `${p.x},${p.y}`).join(' L ')}`}
                  fill="none"
                  stroke={
                    sandboxMode === 'trs' && trsOrder[0] === 'R' ? '#60a5fa' : 'rgba(245, 158, 11, 0.45)'
                  }
                  strokeWidth="1.5"
                  strokeDasharray="4 2.5"
                  className="animate-pulse"
                />
              )}

              {/* Render transformed model geometry polygons */}
              {activeMesh.faces.map((face, fIdx) => {
                // Ensure all face vertices index successfully
                if (face.indices.some(idx => !projectedNodes[idx])) return null;
                const pointsStr = face.indices.map(idx => `${projectedNodes[idx].x},${projectedNodes[idx].y}`).join(' ');

                return (
                  <polygon
                    key={`sandbox-face-${fIdx}`}
                    points={pointsStr}
                    fill={face.color}
                    stroke="#ffffff"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                    className="transition-colors duration-150"
                  />
                );
              })}

              {/* Render dynamic vertices with glowing circles */}
              {projectedNodes.map((node) => (
                <g key={`sand-v-${node.idx}`}>
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r="3.5"
                    fill="#3b82f6"
                    stroke="#ffffff"
                    strokeWidth="1.0"
                  />
                  <text
                    x={node.x + 6}
                    y={node.y - 4}
                    fill="rgba(255, 255, 255, 0.75)"
                    className="font-mono text-[8px] font-extrabold select-none"
                  >
                    v{node.idx}
                  </text>
                </g>
              ))}

              {/* Dynamic trajectory centroid spot */}
              {projectedNodes.length > 0 && (
                (() => {
                  // Calculate average projected centroid position for visual display
                  let sumX = 0, sumY = 0;
                  projectedNodes.forEach(n => { sumX += n.x; sumY += n.y; });
                  const cntX = sumX / projectedNodes.length;
                  const cntY = sumY / projectedNodes.length;
                  return (
                    <g>
                      <circle cx={cntX} cy={cntY} r="5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" className="animate-ping" style={{ animationDuration: '2s' }} />
                      <circle cx={cntX} cy={cntY} r="4" fill="#d97706" stroke="#ffffff" strokeWidth="1" />
                      <text x={cntX + 7} y={cntY + 9} fill="#fbbf24" className="font-mono text-[7.5px] font-bold bg-zinc-950 px-1 py-0.5 rounded shadow-sm">
                        Centroid (x', y')
                      </text>
                    </g>
                  );
                })()
              )}
            </svg>

            {/* Quick telemetry coordinate overlay info */}
            <div className="w-full mt-3 grid grid-cols-3 gap-2 text-[9.5px] font-mono text-zinc-400 bg-zinc-900 border border-zinc-800 p-2 rounded-lg">
              <div>
                <span>矩阵级联类型:</span>
                <span className="block text-indigo-400 font-bold uppercase">{sandboxMode} mode</span>
              </div>
              <div>
                <span>质心物理投影点:</span>
                <span className="block text-amber-400 font-bold">
                  {projectedNodes.length > 0 
                    ? `(${Math.round(projectedNodes[0].x)}, ${Math.round(projectedNodes[0].y)})`
                    : 'N/A'}
                </span>
              </div>
              <div>
                <span>交换律抗性 (Commutative):</span>
                <span className="text-rose-450 font-bold block">NON-COMMUTATIVE (A×B≠B×A)</span>
              </div>
            </div>
          </div>

          {/* Dynamic Scientific Analysis Warning Display Column */}
          <div className={`border rounded-xl p-4 text-xs leading-relaxed shadow-xs ${dynamicExplain.accent} border-zinc-200 transition-all duration-300`}>
            <div className="flex gap-2.5 items-start">
              {dynamicExplain.status === 'success' ? (
                <CheckCircle className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : dynamicExplain.status === 'warning' ? (
                <Compass className="h-5 w-5 text-blue-600 shrink-0 mt-0.5 animate-spin" style={{ animationDuration: '3s' }} />
              ) : (
                <AlertTriangle className="h-5 w-5 text-rose-500 shrink-0 mt-0.5 animate-bounce" />
              )}
              
              <div className="space-y-1">
                <strong className="block text-zinc-900 font-bold text-xs uppercase tracking-wide">
                  {dynamicExplain.title}
                </strong>
                <p className="text-zinc-650 text-[11px] leading-relaxed">
                  {dynamicExplain.desc}
                </p>
                <div className="pt-2 border-t border-zinc-200/50 mt-2 flex items-center justify-between text-[10px] text-zinc-500">
                  <span>观察质心的虚线运动轨迹，直观识别公转与自转。</span>
                  <button
                    onClick={() => {
                      let text = `我想了解在3D图形学中，关于 ${sandboxMode === 'trs' ? 'TRS' : 'MVP'} 矩阵相乘乘积顺序为什么无法满足交换律 (${(sandboxMode === 'trs' ? trsOrder : mvpOrder).join(' × ')} vs 常规顺序)？请给出数学公理推演与极佳释意。`;
                      onSendMessage(text);
                    }}
                    className="px-2 py-0.5 bg-white border border-zinc-200 hover:bg-zinc-50 rounded font-semibold text-zinc-700 cursor-pointer"
                  >
                    AI 深度数理解析 🗝️
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Matrix Coefficents real-time grid */}
          <div className="bg-white border border-zinc-200 rounded-xl p-4.5 space-y-3 shadow-xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-700 block flex items-center gap-1.5 border-b border-zinc-100 pb-2">
              <FileCode className="h-4 w-4 text-zinc-400" />
              级联复合4x4变换矩阵参数值
            </span>
            <div className="grid grid-cols-4 gap-1 text-[10px] text-zinc-800 font-mono text-center">
              {activeComposedMatrix.map((val, idx) => {
                const row = Math.floor(idx / 4);
                const col = idx % 4;
                // Highlight diagonal elements representing scale/homogenous or translation columns
                let style = 'bg-zinc-50 border-zinc-150 text-zinc-500';
                if (row === col) style = 'bg-indigo-50/50 text-indigo-700 font-semibold border-indigo-200';
                if (col === 3 && row < 3) style = 'bg-rose-50/50 text-rose-700 font-semibold border-rose-200'; // Translation aspects
                
                return (
                  <div key={idx} className={`p-1.5 border rounded-md whitespace-nowrap overflow-hidden text-ellipsis ${style}`} title={`Row ${row}, Col ${col}`}>
                    {val.toFixed(3)}
                  </div>
                );
              })}
            </div>
            <p className="text-[9.5px] text-zinc-400 leading-normal">
              注：红色格子代指复合后的物理平移分量；蓝色格子代指复合轴坐标缩放转换比例。此矩阵为实时相乘链积所得。
            </p>
          </div>

        </div>

      </div>

    </div>
  );
}
