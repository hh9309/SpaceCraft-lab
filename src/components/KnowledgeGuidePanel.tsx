import React from 'react';
import { BookOpen, RefreshCw, Layers, Sliders, Play, Move, HelpCircle, Activity, Video, Grid3X3, Rotate3d, Compass } from 'lucide-react';
import { ActiveTab } from '../types';

interface KnowledgeGuidePanelProps {
  activeTab: ActiveTab;
}

export default function KnowledgeGuidePanel({ activeTab }: KnowledgeGuidePanelProps) {
  // Render content based on activeTab
  switch (activeTab) {
    case 'rotation':
      return (
        <div className="p-6 space-y-6 overflow-y-auto h-full pb-20 scrollbar-none">
          {/* Header */}
          <div className="flex items-center gap-3 border-b border-zinc-200 pb-4">
            <div className="p-2 bg-blue-50 border border-blue-200 text-blue-600 rounded-lg">
              <Rotate3d className="h-6 w-6 animate-spin-slow" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-zinc-900">旋转宇宙：三维定向与旋转几何学</h2>
              <p className="text-xs text-zinc-500">探究欧拉角、万向节锁与四元数（Quaternions）的代数矩阵奥秘</p>
            </div>
          </div>

          {/* Core Concept */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-3 shadow-xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-blue-700 flex items-center gap-1.5">
                <Compass className="h-4 w-4" /> 什么是欧拉角 (Euler Angles)？
              </h3>
              <p className="text-zinc-650 text-xs leading-relaxed">
                欧拉角是莱昂哈德·欧拉引入的，用以确定刚体参照系相对于固定坐标系的方位。在 3D 图形学中，它们通常写为：
              </p>
              <ul className="text-xs text-zinc-600 space-y-1.5 list-disc pl-4 font-sans leading-relaxed">
                <li><strong className="text-zinc-800">Pitch (俯仰角 - RotX)</strong>: 绕局部 X 轴方向的旋转（飞机上下抬头俯冲）。</li>
                <li><strong className="text-zinc-800">Yaw (偏航角 - RotY)</strong>: 绕局部 Y 轴方向的旋转（飞机在海平面左右偏转）。</li>
                <li><strong className="text-zinc-800">Roll (翻滚角 - RotZ)</strong>: 绕局部 Z 轴方向的旋转（飞机机翼侧向翻转）。</li>
              </ul>
              <div className="bg-zinc-50 p-3 rounded-lg border border-zinc-200 text-[10.5px] leading-relaxed text-zinc-500 italic mt-2">
                注意：欧拉角旋转具有极其严格的“旋转顺序”（如 XYZ 或 YZX），不同的乘积顺序将产生完全相异的最终顶点方向。
              </div>
            </div>

            <div className="bg-zinc-50/50 border border-zinc-200 rounded-xl p-5 space-y-3 flex flex-col justify-between shadow-xs">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                  万向节死锁 (Gimbal Lock) 危机
                </h3>
                <p className="text-zinc-650 text-xs leading-relaxed">
                  当使用顺序旋转（如 XYZ）并且第二轴（Y 轴）旋转至正好 <strong className="text-zinc-900">±90°</strong> 时，就会触发万向锁。此时，代表 X 轴和 Z 轴旋转的转盘平面重合在了一起。
                </p>
                <p className="text-zinc-600 text-xs mt-2 leading-relaxed">
                  这导致原本在三维世界中具有三个旋转自由度的刚体系统，变为了只能在二维层面上转动的单薄平面，永久丢失了一个维度的旋转能力。
                </p>
              </div>
              <div className="bg-amber-50/40 border border-amber-100 p-3 rounded text-[11px] leading-relaxed text-amber-900 font-sans mt-2">
                🚀 <strong className="text-amber-950 font-semibold">历史回响:</strong> 在著名的阿波罗 11 号登月舱上，宇航员们为了避开内部陀螺仪可能带来的万向锁失控，不得不手动驾驶并改变路线，因为万向锁会导致飞船姿态传感器直接崩溃瘫痪。
              </div>
            </div>
          </div>

          {/* Mathematical Proof */}
          <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4 shadow-xs">
            <h3 className="text-xs font-bold uppercase text-zinc-800 flex items-center gap-1.5 border-b border-zinc-100 pb-2">
              📊 欧拉变换矩阵推导 (Euler rotation matrices)
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs font-mono">
              <div className="p-3 bg-zinc-50 rounded border border-zinc-200">
                <span className="text-blue-600 font-bold block mb-1">Rot_x (θ) :</span>
                <span className="block border-l-2 border-zinc-400 pl-2">
                  [  1,      0,       0    ]<br />
                  [  0,  cos(θ), -sin(θ)  ]<br />
                  [  0,  sin(θ),  cos(θ)  ]
                </span>
              </div>
              <div className="p-3 bg-zinc-50 rounded border border-zinc-200">
                <span className="text-indigo-600 font-bold block mb-1">Rot_y (θ) :</span>
                <span className="block border-l-2 border-zinc-400 pl-2">
                  [  cos(θ),  0,  sin(θ)  ]<br />
                  [    0,     1,     0     ]<br />
                  [ -sin(θ),  0,  cos(θ)  ]
                </span>
              </div>
              <div className="p-3 bg-zinc-50 rounded border border-zinc-200">
                <span className="text-emerald-600 font-bold block mb-1">Rot_z (θ) :</span>
                <span className="block border-l-2 border-zinc-400 pl-2">
                  [ cos(θ), -sin(θ),  0  ]<br />
                  [ sin(θ),  cos(θ),  0  ]<br />
                  [   0,       0,     1  ]
                </span>
              </div>
            </div>
            <p className="text-zinc-500 text-[11px] font-sans leading-relaxed mt-1">
              当第二步乘积变换中绕 Y 轴选择旋转 90度 (θ = 90°) 时，正弦值 1 与余弦值 0 会巧妙地将多个列转换为常数，消除掉了旋转顺序里中第一项和第三项变量的差分自由度。也就是为什么现代游戏引擎（如 Unity、Unreal）内部所有涉及物理旋转、球形差值插值的底层实现都会谱写公式摒弃欧拉角，全盘采用 <strong className="text-blue-600">四元数 (Quaternions)</strong> 的基本缘由。
            </p>
          </div>

          {/* Visual Blueprint Diagram */}
          <div className="bg-blue-50/20 border border-blue-100 rounded-xl p-4 flex flex-col md:flex-row items-center gap-4 shadow-inner">
            <div className="shrink-0 flex items-center justify-center bg-blue-100/50 p-2.5 rounded-full text-blue-600">
              <Compass className="h-8 w-8 animate-pulse text-blue-650" />
            </div>
            <div className="text-xs space-y-1">
              <strong className="text-zinc-900 block font-semibold">💡 四元数 (Quaternions - 4D 轴角表示法)</strong>
              <p className="text-zinc-650 leading-relaxed">
                四元数定义为 $q = w + xi + yj + zk$，它运行在一个非交换性的代数四维空间。使用一个四维球体表示三维球面状态，它完全规避了三角函数的奇异极值死锁，并且具有超高效率的球面线性插值（Slerp）能力，完美解决游戏中的平滑姿态过渡。
              </p>
            </div>
          </div>
        </div>
      );

    case 'homogeneous':
      return (
        <div className="p-6 space-y-6 overflow-y-auto h-full pb-20 scrollbar-none">
          {/* Header */}
          <div className="flex items-center gap-3 border-b border-zinc-200 pb-4">
            <div className="p-2 bg-indigo-50 border border-indigo-200 text-indigo-600 rounded-lg">
              <Grid3X3 className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-zinc-900">齐次空间：非欧氏几何与 4D 仿射投影</h2>
              <p className="text-xs text-zinc-500">深入理解 w 分量、平移矩阵表达与透视缩放的代数真相</p>
            </div>
          </div>

          {/* Core Concept */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-3 shadow-xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                <Grid3X3 className="h-4 w-4" /> 什么是齐次坐标 (Homogeneous Coordinates)？
              </h3>
              <p className="text-zinc-650 text-xs leading-relaxed">
                齐次坐标就是将原本的 $n$ 维向量用一个 $n+1$ 维向量来表示。在 3D 计算中，原本的 $(x, y, z)$ 被代数扩展为四元组：
              </p>
              <div className="bg-zinc-50 p-3 rounded border border-zinc-200 text-center text-xs font-mono font-bold text-zinc-800">
                P_homogeneous = ( X, Y, Z, W )
              </div>
              <p className="text-zinc-650 text-xs leading-relaxed">
                它能让所有的图形变换（平移、旋转、缩放、切变、透视投影）统一写作 <strong className="text-indigo-600">4x4 的矩阵乘法</strong>（齐次变换），使硬件 GPU 渲染流水线效率实现指数级暴增。
              </p>
            </div>

            <div className="bg-zinc-50/50 border border-zinc-200 rounded-xl p-5 space-y-3 shadow-xs flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  解密极其神奇的 W 分量
                </h3>
                <p className="text-zinc-650 text-xs leading-relaxed">
                  在齐次网格运算中，第四分量 <strong className="text-zinc-900">w</strong> 的取值直接定义了该实体的代数性质：
                </p>
                <ul className="text-xs text-zinc-600 space-y-1.5 list-disc pl-4 mt-1">
                  <li><strong className="text-zinc-800">W = 1.0 (点位置)</strong>: 纯粹的三维空间坐标，完美接受 3D 平移以及旋转变换影响。</li>
                  <li><strong className="text-zinc-800">W = 0.0 (无穷远处向量)</strong>: 代表一个“纯方向”，它对原点位置平移具有天然的免疫。</li>
                </ul>
              </div>
              <div className="bg-emerald-50/40 border border-emerald-100 p-3 rounded text-[11px] leading-relaxed text-zinc-700 font-sans mt-2">
                💡 <strong className="text-emerald-900 font-semibold">数学直觉：</strong> 如果把 $(x, y, z, w)$ 看作三维投影，当 $w \to 0$ 时，空间坐标在欧氏三维原点视角中将被“推到无穷远处”。因此 $w=0$ 在光照物理计算中完美地代表了类似太阳光的“平行直射光源（Directional Light）”。
              </div>
            </div>
          </div>

          {/* Theoretical proof why 3x3 model fails */}
          <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4 shadow-xs">
            <h3 className="text-xs font-bold uppercase text-zinc-800 flex items-center gap-1.5 border-b border-zinc-100 pb-2">
              📐 欧氏 3D 转换痛点：为什么必须使用 4x4 仿射矩阵？
            </h3>
            <p className="text-zinc-650 text-xs leading-relaxed">
              如果我们试图进行空间平移 $x' = x + t_x$，利用纯 3x3 矩阵是不可能通过乘积得到的，因为平移本身是一个非线性仿射。
            </p>
            <div className="p-3.5 bg-zinc-50 rounded-lg border border-zinc-150 font-mono text-[11px] text-zinc-800 flex flex-col md:flex-row items-center justify-around gap-4 shadow-inner">
              <div className="space-y-1 border-r border-zinc-250 pr-4">
                <span className="text-blue-600 block font-semibold mb-1">平移矩阵（Affine Translation）:</span>
                [  1,  0,  0,  tx  ]<br />
                [  0,  1,  0,  ty  ]<br />
                [  0,  0,  1,  tz  ]<br />
                [  0,  0,  0,   1  ]
              </div>
              <div className="space-y-1">
                <span className="text-indigo-600 block font-semibold mb-1">切变矩阵（Shear Skew）:</span>
                [  1,  skew,  0,  0  ]<br />
                [  0,   1,    0,  0  ]<br />
                [  0,   0,    1,  0  ]<br />
                [  0,   0,    0,  1  ]
              </div>
            </div>
            <p className="text-zinc-500 text-[11px] font-sans leading-relaxed">
              借助 4D 维度中多出来的 $w$ 变量，平移参数 $t_x, t_y, t_z$ 乘以 $w$ 就可以直接加算到原先的位置分量中。切变（Shear）控制也类似于把物体沿某条轴线斜向推离，这一仿射极有利于在 UI 交互动画或模拟风吹旗帜飘散效果时产生逼真形变。
            </p>
          </div>
        </div>
      );

    case 'pipeline':
      return (
        <div className="p-6 space-y-6 overflow-y-auto h-full pb-20 scrollbar-none">
          {/* Header */}
          <div className="flex items-center gap-3 border-b border-zinc-200 pb-4">
            <div className="p-2 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-lg">
              <Video className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-zinc-900">图形流水线：古典 Model-View-Projection 传输链</h2>
              <p className="text-xs text-zinc-500">探究顶点从本地模型网格如何逐步流变投影至最终显示器上的像素</p>
            </div>
          </div>

          {/* MVP steps breakdown */}
          <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4 shadow-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
              📌 GPU 渲染金字塔：MVP 变换阶段
            </h3>
            <p className="text-zinc-650 text-xs leading-relaxed">
              顶点在最终变成光栅像素前，会依次穿过三个截然不同的 4x4 矩阵合并大山：
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-lg space-y-1">
                <span className="px-2 py-0.5 bg-blue-100/60 text-blue-800 text-[10px] font-mono font-bold rounded">1. M - MODEL MATRIX (模型世界转)</span>
                <p className="text-[11px] text-zinc-650 pt-2 leading-relaxed">
                  将顶点从本地三维模型坐标系（Model Space）旋转缩放后转换至世界空间（World Space）。
                </p>
              </div>

              <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-lg space-y-1">
                <span className="px-2 py-0.5 bg-indigo-100/60 text-indigo-800 text-[10px] font-mono font-bold rounded">2. V - VIEW MATRIX (绝对相机视角)</span>
                <p className="text-[11px] text-zinc-650 pt-2 leading-relaxed">
                  将世界坐标系的所有事物拉拽并参照相机的朝向转换为摄像机视角坐标系（Camera / View Space）。
                </p>
              </div>

              <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-lg space-y-1">
                <span className="px-2 py-0.5 bg-amber-100/60 text-amber-800 text-[10px] font-mono font-bold rounded">3. P - PROJECTION MATRIX (透视投影)</span>
                <p className="text-[11px] text-zinc-650 pt-2 leading-relaxed">
                  对椎体内的事物实施高程挤压透视投影，将其映射至标准化裁剪体坐标空间内（Clip Space）。
                </p>
              </div>
            </div>
          </div>

          {/* Projection mathematics */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-3 shadow-xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-purple-700 flex items-center gap-1.5">
                📐 为什么说“透视除法”（Perspective Division）极其重要？
              </h3>
              <p className="text-zinc-650 text-xs leading-relaxed">
                当顶点乘以投影矩阵 $P$ 之后，得到的仍是一个齐次分量 $w_c \neq 1.0$ 的四维坐标。为了真正将远小近大的透视体积绘制到二维画布上，GPU 必须依靠硅晶圆核心硬件实施终极核算法：
              </p>
              <div className="bg-purple-50/50 border border-purple-200 p-3 rounded font-mono text-[11px] text-center text-purple-950">
                x_ndc = x_clip / w_clip<br />
                y_ndc = y_clip / w_clip<br />
                z_ndc = z_clip / w_clip
              </div>
              <p className="text-zinc-650 text-[11px] leading-relaxed">
                这一步用非线性坐标去分母，也就是为什么离镜头近的景物会显得极高大，而远处景物由于 $w_clip$（正比于距离 $z$）非常巨大，除积之后迅速向中心点汇拢。
              </p>
            </div>

            <div className="bg-zinc-50/50 border border-zinc-200 rounded-xl p-5 space-y-3 shadow-xs flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  ⚔️ 裁剪体视域与 Near / Far 问题
                </h3>
                <p className="text-zinc-650 text-xs leading-relaxed mt-1">
                  图形系统设定有“近裁剪面（Near）”和“远裁剪面（Far）”。任何在这个视觉深度范围外的三角形面片，都将遭遇硬件直接截断裁剪（Frustum Clipping），不进入光栅处理器。
                </p>
                <p className="text-zinc-500 text-[11px] italic mt-2 leading-relaxed">
                  警告：如果将近裁剪面拉得比远裁剪面更远，或者将 FOV 视场角缩减到 0，你的 MVP 视椎体将会发生毁灭性矩阵坍塌，屏幕上将一团乌黑。
                </p>
              </div>
              <div className="border-t border-zinc-200 pt-3">
                <span className="text-[10px] uppercase font-mono tracking-wider font-semibold text-zinc-500">
                  ⚡ 矩阵合并定理: v_screen = Viewport * P * V * M * v_local
                </span>
              </div>
            </div>
          </div>
        </div>
      );

    case 'skeleton':
      return (
        <div className="p-6 space-y-6 overflow-y-auto h-full pb-20 scrollbar-none">
          {/* Header */}
          <div className="flex items-center gap-3 border-b border-zinc-200 pb-4">
            <div className="p-2 bg-amber-50 border border-amber-200 text-amber-600 rounded-lg">
              <Layers className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-zinc-900">骨骼蒙皮：双关节变矩阵与正向动力学</h2>
              <p className="text-xs text-zinc-500">深入推导骨骼矩阵如何联动合并，及线性网格蒙皮权重运算</p>
            </div>
          </div>

          {/* FK and Skinning principles */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-3 shadow-xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                🐒 什么是正向动力学 (Forward Kinematics - FK)？
              </h3>
              <p className="text-zinc-650 text-xs leading-relaxed">
                正向动力学是一种自上而下逐级传递旋转矩阵的技术。在角色动画结构树中，每一个远端骨节（例如手腕 Wrist）的世界矩阵都是之前父级关节世界状态和它自身局部自转的级联：
              </p>
              <div className="bg-zinc-50 p-3 rounded border border-zinc-250 font-mono text-center text-xs text-indigo-950 font-bold">
                M_wrist = M_shoulder * M_elbow * R_wrist
              </div>
              <p className="text-zinc-650 text-xs leading-relaxed">
                我们在左侧面板操作的滑块直接配置这些层级链中的相对倾斜姿态。旋转父骨骼时，所有子节点也会像自然状态的脊柱一样一起优雅翻动。
              </p>
            </div>

            <div className="bg-zinc-50/50 border border-zinc-200 rounded-xl p-5 space-y-3 shadow-xs flex flex-col justify-between overflow-hidden">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                  顶点蒙皮流变（Vertex Skinning）
                </h3>
                <p className="text-zinc-650 text-xs leading-relaxed">
                  单纯旋转骨骼只会让关节像没有血肉的机械臂一样生硬断开。为了让表面形成平滑有弹性的皮肤轮廓，三维网格上的每个顶点都被赋予了一组 <strong className="text-zinc-900">“骨骼权重 (Weights)”</strong>。
                </p>
                <div className="bg-amber-100/35 border border-amber-200 p-2 text-[10px] leading-relaxed text-amber-900 rounded font-mono mt-1 italic">
                  v_skinned = w_1 * (M_1 * v_bind) + w_2 * (M_2 * v_bind)
                </div>
              </div>
              <p className="text-zinc-500 text-[10.5px] leading-relaxed pt-1.5">
                因为有了骨骼权重系数，顶点并不是死守在某个局部关节上，而是受到两个或多个骨骼旋转力量的互相拉锯并按比例混合。这在手指弯曲或翅膀震颤时呈现完美的圆弧，不会产生破面。
              </p>
            </div>
          </div>

          {/* Timeline Interpolation */}
          <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4 shadow-xs">
            <h3 className="text-xs font-bold uppercase text-zinc-800 flex items-center gap-1.5 border-b border-zinc-100 pb-2">
              ⏱️ 动画插值插片与关键帧机制
            </h3>
            <p className="text-zinc-650 text-xs leading-relaxed">
              为了不需要手动一帧一帧定义全部关节。动画师往往仅在第 $0$ 帧、第 $30$ 帧等关键节点制作精细骨骼姿势：
            </p>
            <div className="p-3 bg-zinc-50 rounded border border-zinc-200 font-sans text-xs flex flex-col gap-2 shadow-inner">
              <span className="text-emerald-700 font-bold">🌟 骨骼角度线性插值(LERP):</span>
              <p className="text-zinc-650 leading-relaxed font-sans text-[11px]">
                设当前在第 15 帧，位于 F_0 (0°) 和 F_30 (45°) 的中点，渲染驱动会自动通过方程：
                <span className="block my-2 p-2 bg-white rounded border border-zinc-200 text-center font-mono font-bold text-indigo-750">
                  θ = θ_prev + (θ_next - θ_prev) * (currentFrame - prevFrame) / (nextFrame - prevFrame)
                </span>
                计算出正好处在中间的 22.5° 转角。这大幅降低了游戏动画的物理存储带宽，极度提高运行效率。
              </p>
            </div>
          </div>
        </div>
      );

    default:
      return null;
  }
}
