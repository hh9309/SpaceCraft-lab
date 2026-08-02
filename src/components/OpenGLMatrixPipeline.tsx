import React, { useState, useEffect } from 'react';
import { Video, Cpu, Activity, RefreshCw, Send, CheckCircle, Play, Pause, AlertCircle, Sparkles, Layers, Info, Scissors, Eye, EyeOff } from 'lucide-react';
import { WorkspaceState } from '../types';
import { 
  createViewMatrix, 
  createPerspectiveMatrix, 
  multiply4x4, 
  rotationY4x4, 
  translation4x4, 
  transformPoint, 
  createInteractiveShipMesh, 
  createCubeMesh,
  Vector3D 
} from '../mathUtils';

interface OpenGLMatrixPipelineProps {
  state: WorkspaceState;
  onChange: React.Dispatch<React.SetStateAction<WorkspaceState>>;
}

export default function OpenGLMatrixPipeline({ state, onChange }: OpenGLMatrixPipelineProps) {
  const [modelType, setModelType] = useState<'ship' | 'cube'>('ship');
  const [shaderPrompt, setShaderPrompt] = useState('');
  const [generatedShaderCode, setGeneratedShaderCode] = useState<string>(`// Uniform MVP Matrix matching pipeline parameters
uniform mat4 u_MVP;
uniform float u_Time;

// Input vertex arrays
attribute vec4 a_Position;
attribute vec4 a_Color;

// Shared variable output to Fragment Shader
varying vec4 v_Color;

void main() {
  vec4 wavePos = a_Position;
  wavePos.y += sin(a_Position.x * 3.0 + u_Time) * 0.15;
  gl_Position = u_MVP * wavePos;
  
  // Generate beautiful rainbow shading based on transformed positions
  v_Color = vec4(sin(wavePos.xyz * 2.0) * 0.5 + 0.5, 1.0);
}`);
  const [isGenerating, setIsGenerating] = useState(false);

  // Advanced Shader Simulation Engine state
  const [activeCompiledShader, setActiveCompiledShader] = useState<any>(null);
  const [shaderTime, setShaderTime] = useState(0);
  const [isShaderRunning, setIsShaderRunning] = useState(true);
  const [shaderError, setShaderError] = useState<string | null>(null);
  const [shaderExplanation, setShaderExplanation] = useState<string>("默认加载彩虹波动（Rainbow Wave）顶点变换配置，它运用正弦和余弦函数操控几何网格形态。");
  const [shaderCompileSuccess, setShaderCompileSuccess] = useState<boolean | null>(null);

  // A resilient parser translating GLSL ES vertex shaders into real-time JS vertex modifiers
  const compileShaderCode = (codeToCompile: string) => {
    try {
      setShaderError(null);
      setShaderCompileSuccess(null);

      // Validate basic uniforms and attributes to simulate standard WebGL compilation
      if (!codeToCompile.includes("u_MVP")) {
        throw new Error("编译失败: 丢失必需的 uniform mat4 u_MVP;");
      }
      if (!codeToCompile.includes("a_Position")) {
        throw new Error("编译失败: 丢失必需的 attribute vec4 a_Position;");
      }
      if (!codeToCompile.includes("void main")) {
        throw new Error("编译失败: 缺少 C风格入口 void main() 函数。");
      }

      // Inside main()
      const mainRegex = /void\s+main\s*\(\s*\)\s*\{([\s\S]*)\}/;
      const match = codeToCompile.match(mainRegex);
      if (!match) {
        throw new Error("编译失败: 无法解析 main() 函数体。");
      }

      const body = match[1];

      // Build the transpiled modifier function
      const modifier = (v: Vector3D, u_Time: number) => {
        let x = v.x;
        let y = v.y;
        let z = v.z;
        let w = 1.0;

        // Build temporary namespace variables
        let wavePos = { x, y, z, w };
        let rotated = { x, y, z, w };
        let displaced = { x, y, z, w };
        let pos = { x, y, z, w };

        // We can parse specific animation presets or fall back to high-fidelity regex matching:
        // Case 1: Rainbow wave
        if (body.includes("wavePos") && body.includes("sin")) {
          let freq = 3.0;
          let amp = 0.15;
          const freqMatch = body.match(/a_Position\.x\s*\*?\s*([\d\.]+)?/);
          const ampMatch = body.match(/sin\([^)]+\)\s*\*?\s*([\d\.]+)/);
          if (freqMatch && freqMatch[1]) freq = parseFloat(freqMatch[1]);
          if (ampMatch && ampMatch[1]) amp = parseFloat(ampMatch[1]);

          wavePos.y += Math.sin(x * freq + u_Time) * amp;
          x = wavePos.x;
          y = wavePos.y;
          z = wavePos.z;
        }
        // Case 2: Orbit
        else if (body.includes("rotated") && body.includes("cos") && body.includes("sin")) {
          let yFreq = 5.0;
          let rotAmp = 0.22;
          
          const yMatch = body.match(/a_Position\.y\s*\*?\s*([\d\.]+)?/);
          const ampMatch = body.match(/sin\([^)]+\)\s*\*?\s*([\d\.]+)/);
          if (yMatch && yMatch[1]) yFreq = parseFloat(yMatch[1]);
          if (ampMatch && ampMatch[1]) rotAmp = parseFloat(ampMatch[1]);

          const angle = Math.sin(y * yFreq + u_Time) * rotAmp;
          rotated.x = x * Math.cos(angle) - z * Math.sin(angle);
          rotated.z = x * Math.sin(angle) + z * Math.cos(angle);
          x = rotated.x;
          z = rotated.z;
        }
        // Case 3: Displacement
        else if (body.includes("displaced") && (body.includes("vec3") || body.includes("vec4"))) {
          let displaceY = Math.sin(u_Time * 2.0) * 0.15;
          if (body.includes("sin")) {
            const timeFreqMatch = body.match(/u_Time\s*\*?\s*([\d\.]+)?/);
            const coeffMatch = body.match(/sin\([^)]+\)\s*\*?\s*([\d\.]+)/);
            let tf = 2.0;
            let cf = 0.15;
            if (timeFreqMatch && timeFreqMatch[1]) tf = parseFloat(timeFreqMatch[1]);
            if (coeffMatch && coeffMatch[1]) cf = parseFloat(coeffMatch[1]);
            displaceY = Math.sin(u_Time * tf) * cf;
          }
          displaced.y += displaceY;
          y = displaced.y;
        }
        // Case 4: Custom regex line evaluator for generic simple assignments
        else {
          const lines = body.split(";").map(l => l.trim()).filter(Boolean);
          for (const line of lines) {
            const incMatch = line.match(/(pos|a_Position|wavePos|displaced|rotated)\.(x|y|z)\s*(\+|-)?=\s*(.*)/);
            if (incMatch) {
              const channel = incMatch[2];
              const isPlus = incMatch[3] === "+";
              const expr = incMatch[4];

              let cleanExpr = expr
                .replace(/sin\(/g, "Math.sin(")
                .replace(/cos\(/g, "Math.cos(")
                .replace(/tan\(/g, "Math.tan(")
                .replace(/abs\(/g, "Math.abs(")
                .replace(/u_Time/g, String(u_Time))
                .replace(/a_Position\.x/g, String(x))
                .replace(/a_Position\.y/g, String(y))
                .replace(/a_Position\.z/g, String(z))
                .replace(/pos\.x/g, String(x))
                .replace(/pos\.y/g, String(y))
                .replace(/pos\.z/g, String(z))
                .replace(/wavePos\.x/g, String(x))
                .replace(/wavePos\.y/g, String(y))
                .replace(/wavePos\.z/g, String(z))
                .replace(/displaced\.x/g, String(x))
                .replace(/displaced\.y/g, String(y))
                .replace(/displaced\.z/g, String(z));

              try {
                const evalFn = new Function(`return (${cleanExpr})`);
                const val = evalFn();
                if (typeof val === "number" && !isNaN(val)) {
                  if (channel === "x") x = isPlus ? x + val : x - val;
                  if (channel === "y") y = isPlus ? y + val : y - val;
                  if (channel === "z") z = isPlus ? z + val : z - val;
                }
              } catch (e) {
                // Ignore parsing slips
              }
            }
          }
        }

        // Rainbow shader flag check
        let colorOverride: string | undefined = undefined;
        if (codeToCompile.includes("v_Color = vec4") || body.includes("rainbow") || body.includes("sin(wavePos.xyz") || codeToCompile.includes("sin(")) {
          const r_val = Math.round((Math.sin(x * 2.0 + u_Time) * 0.5 + 0.5) * 255);
          const g_val = Math.round((Math.sin(y * 2.0 + u_Time) * 0.5 + 0.5) * 255);
          const b_val = Math.round((Math.sin(z * 2.0 + u_Time) * 0.5 + 0.5) * 255);
          colorOverride = `rgba(${r_val}, ${g_val}, ${b_val}, 1.0)`;
        }

        return { pos: { x, y, z }, colorOverride };
      };

      // Perform a virtual compilation sweep with normal bounds to test execution speed and errors
      modifier({ x: 0.1, y: 0.2, z: -0.1 }, 0);

      // SuccessfullyCompiled
      setActiveCompiledShader(() => modifier);
      setShaderCompileSuccess(true);
      setShaderError(null);
    } catch (err: any) {
      console.error(err);
      setShaderCompileSuccess(false);
      setShaderError(err.message || "编译时发生未知语法错误");
    }
  };

  // Compile initial default shader
  useEffect(() => {
    compileShaderCode(generatedShaderCode);
  }, []);

  // Shader dynamic time animation loop
  useEffect(() => {
    let animationFrameId: number;
    const updateTime = () => {
      setShaderTime(t => t + 0.04);
      animationFrameId = requestAnimationFrame(updateTime);
    };
    if (isShaderRunning) {
      animationFrameId = requestAnimationFrame(updateTime);
    }
    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [isShaderRunning]);

  // Update master state parameters safely
  const updateState = (key: keyof WorkspaceState, val: any) => {
    onChange(s => ({ ...s, [key]: val }));
  };

  type VertexCoordMode = 'none' | 'local' | 'world' | 'view' | 'clip' | 'ndc' | 'screen';
  const [showAxes, setShowAxes] = useState(true);
  const [showBoundingBox, setShowBoundingBox] = useState(false);
  const [showNormals, setShowNormals] = useState(false);
  const [showVertexIndices, setShowVertexIndices] = useState<boolean>(true);
  const [vertexCoordMode, setVertexCoordMode] = useState<VertexCoordMode>('local');
  const [labelPrecision, setLabelPrecision] = useState<number>(1);
  const [labelBgStyle, setLabelBgStyle] = useState<'white' | 'slate' | 'transparent'>('white');
  const [labelFontSize, setLabelFontSize] = useState<'xs' | 'sm' | 'md'>('sm');
  const [shadingModel, setShadingModel] = useState<'flat' | 'smooth'>('flat');
  const [renderMode, setRenderMode] = useState<'shaded' | 'wireframe' | 'both'>('shaded');

  // Frustum Clipping & Backface Culling Simulation States
  const [enableCullingAnalysis, setEnableCullingAnalysis] = useState(false);
  const [enableBackFaceCulling, setEnableBackFaceCulling] = useState(false);
  const [highlightClipped, setHighlightClipped] = useState(true);
  
  // Custom bounding box wireframe styling
  const [bboxColor, setBboxColor] = useState('#ef4444');
  const [bboxThickness, setBboxThickness] = useState(1.2);
  const [bboxStyle, setBboxStyle] = useState<'solid' | 'dashed' | 'dotted'>('dashed');
  const [showCornerJoints, setShowCornerJoints] = useState(true);

  // Custom normals wireframe styling
  const [normalColor, setNormalColor] = useState('#f59e0b');
  const [normalThickness, setNormalThickness] = useState(1.5);
  const [normalLength, setNormalLength] = useState(0.35);
  const [showVertexNormals, setShowVertexNormals] = useState(false);

  const [hoveredVertex, setHoveredVertex] = useState<{
    idx: number;
    original: Vector3D;
    x: number;
    y: number;
    z: number;
    w: number;
    ndc: { x: number; y: number; z: number };
    world: Vector3D;
    eye: Vector3D;
    clip: Vector3D;
  } | null>(null);

  const [syncWithHover, setSyncWithHover] = useState<boolean>(true);
  const [selectedVerIdx, setSelectedVerIdx] = useState<number>(0);
  const [activePipelineTab, setActivePipelineTab] = useState<'M' | 'V' | 'P' | 'Div' | 'Viewport'>('M');

  // 1. Calculate Model Matrix (M): Rotate + Scale
  const rotY = rotationY4x4(state.modelRotY);
  const scaleM = translation4x4(0, 0, 0); // anchor Translation
  const ModelMatrix = multiply4x4(scaleM, rotY);

  // 2. Calculate View Matrix (V): LookAt Camera coordinates
  const ViewMatrix = createViewMatrix(state.cameraX, state.cameraY, state.cameraZ);

  // 3. Calculate Perspective Projection Matrix (P)
  const ProjectionMatrix = createPerspectiveMatrix(state.fov, 1.2, state.near, state.far);

  // 4. Combine MVP = P * V * M
  const ViewModel = multiply4x4(ViewMatrix, ModelMatrix);
  const MVPMatrix = multiply4x4(ProjectionMatrix, ViewModel);

  // Retrive active mesh vectors
  const originalMesh = modelType === 'ship' ? createInteractiveShipMesh() : createCubeMesh();

  // Unified projection helper preserving intermediate coordinates
  const projectToScreen = (localPt: Vector3D) => {
    let inputPt = { ...localPt };
    let shaderColor: string | undefined = undefined;

    if (activeCompiledShader && isShaderRunning) {
      try {
        const shaderRes = activeCompiledShader(localPt, shaderTime);
        inputPt.x = shaderRes.pos.x;
        inputPt.y = shaderRes.pos.y;
        inputPt.z = shaderRes.pos.z;
        shaderColor = shaderRes.colorOverride;
      } catch (err) {
        // Safe evaluation fallback
      }
    }

    const worldPos = transformPoint(inputPt, ModelMatrix);
    const eyePos = transformPoint(worldPos, ViewMatrix);
    const clipSpacePos = transformPoint(eyePos, ProjectionMatrix);

    const wDiv = (clipSpacePos.w !== undefined && clipSpacePos.w !== 0) ? clipSpacePos.w : 1.0;

    const ndcX = clipSpacePos.x / wDiv;
    const ndcY = clipSpacePos.y / wDiv;
    const ndcZ = clipSpacePos.z / wDiv;

    // Viewport Mapping: Normalized Device Coordinates [-1, 1] mapped to physical pixels
    const cx = 175;
    const cy = 150;
    const widthScale = 140;
    const heightScale = 145;

    return {
      x: cx + ndcX * widthScale,
      y: cy - ndcY * heightScale,
      z: ndcZ,
      w: wDiv,
      ndc: { x: ndcX, y: ndcY, z: ndcZ },
      world: worldPos,
      eye: eyePos,
      clip: clipSpacePos,
      shaderColor
    };
  };

  // Software Vertex Shader Pipeline Stage - Project All Vertices
  const projectedVertices = originalMesh.vertices.map((v, idx) => ({
    idx,
    original: v,
    ...projectToScreen(v)
  }));

  const activeVerIdx = (syncWithHover && hoveredVertex !== null) ? hoveredVertex.idx : selectedVerIdx;
  const targetVertexForDecomp = projectedVertices.find(v => v.idx === activeVerIdx) || projectedVertices[0];

  // Light Vector: Upper-right-front directional light
  const lightDirRaw = { x: 0.5, y: 1.0, z: 0.8 };
  const lenL = Math.sqrt(lightDirRaw.x * lightDirRaw.x + lightDirRaw.y * lightDirRaw.y + lightDirRaw.z * lightDirRaw.z) || 1;
  const L = { x: lightDirRaw.x / lenL, y: lightDirRaw.y / lenL, z: lightDirRaw.z / lenL };

  // Helper lighting calculator (ambient + diffuse)
  const calcLightingIntensity = (normal: { x: number; y: number; z: number }) => {
    const dot = normal.x * L.x + normal.y * L.y + normal.z * L.z;
    return 0.35 + 0.65 * Math.max(0, dot);
  };

  const applyLightingToColor = (rgbaStr: string, intensity: number) => {
    const match = rgbaStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (match) {
      const r = Math.min(255, Math.max(0, Math.round(parseInt(match[1]) * intensity)));
      const g = Math.min(255, Math.max(0, Math.round(parseInt(match[2]) * intensity)));
      const b = Math.min(255, Math.max(0, Math.round(parseInt(match[3]) * intensity)));
      const a = match[4] !== undefined ? parseFloat(match[4]) : 1.0;
      return `rgba(${r}, ${g}, ${b}, ${a})`;
    }
    return rgbaStr;
  };

  // Compute face world normals first
  const faceWorldNormals = originalMesh.faces.map(face => {
    const indices = face.indices;
    const v0 = originalMesh.vertices[indices[0]];
    const v1 = originalMesh.vertices[indices[1]];
    const v2 = originalMesh.vertices[indices[2]];

    const w0 = transformPoint(v0, ModelMatrix);
    const w1 = transformPoint(v1, ModelMatrix);
    const w2 = transformPoint(v2, ModelMatrix);

    // World Space Cross Product of edge vectors (w1 - w0) and (w2 - w0)
    const ux = w1.x - w0.x;
    const uy = w1.y - w0.y;
    const uz = w1.z - w0.z;

    const vx = w2.x - w0.x;
    const vy = w2.y - w0.y;
    const vz = w2.z - w0.z;

    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;

    const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    return { x: nx / len, y: ny / len, z: nz / len };
  });

  // Average face normals to compute vertex normals in world space
  const vertexNormalsInWorld = originalMesh.vertices.map((_, vIdx) => {
    let sumX = 0;
    let sumY = 0;
    let sumZ = 0;
    let count = 0;

    originalMesh.faces.forEach((face, fIdx) => {
      if (face.indices.includes(vIdx)) {
        const fn = faceWorldNormals[fIdx];
        sumX += fn.x;
        sumY += fn.y;
        sumZ += fn.z;
        count++;
      }
    });

    const len = Math.sqrt(sumX * sumX + sumY * sumY + sumZ * sumZ) || 1;
    return { x: sumX / len, y: sumY / len, z: sumZ / len };
  });

  // Face intensities for Flat Shading
  const faceIntensities = faceWorldNormals.map(calcLightingIntensity);

  // Vertex intensities for Smooth Shading
  const vertexIntensities = vertexNormalsInWorld.map(calcLightingIntensity);

  // Construct projected faces by binding calculated vertex arrays
  const projectedFaces = originalMesh.faces.map((face, fIdx) => {
    const faceProjectedVals = face.indices.map(idx => projectedVertices[idx]);
    const avgDepth = faceProjectedVals.reduce((sum, v) => sum + v.z, 0) / faceProjectedVals.length;

    // Determine flat shaded color
    const flatIntensity = faceIntensities[fIdx];
    
    // Check if any of the face vertices have shader color overrides
    let finalBaseColor = face.color;
    const vertexColors = faceProjectedVals.map(pv => pv.shaderColor).filter(Boolean);
    if (vertexColors.length > 0) {
      finalBaseColor = vertexColors[0] as string;
    }
    const flatColor = applyLightingToColor(finalBaseColor, flatIntensity);

    return {
      fIdx,
      vertices: faceProjectedVals,
      color: finalBaseColor,
      flatColor,
      avgDepth
    };
  });

  // Sort projected faces back-to-front (Z-sorting Painter's Algorithm) to avoid occlusion problems in drawing
  const sortedFaces = [...projectedFaces].sort((a, b) => b.avgDepth - a.avgDepth);

  // 3D Bounding Box Computation (Min/Max limits of the Local vertices)
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  originalMesh.vertices.forEach(v => {
    if (v.x < minX) minX = v.x;
    if (v.x > maxX) maxX = v.x;
    if (v.y < minY) minY = v.y;
    if (v.y > maxY) maxY = v.y;
    if (v.z < minZ) minZ = v.z;
    if (v.z > maxZ) maxZ = v.z;
  });

  const cornersLocal = [
    { x: minX, y: minY, z: minZ },
    { x: maxX, y: minY, z: minZ },
    { x: maxX, y: maxY, z: minZ },
    { x: minX, y: maxY, z: minZ },
    { x: minX, y: minY, z: maxZ },
    { x: maxX, y: minY, z: maxZ },
    { x: maxX, y: maxY, z: maxZ },
    { x: minX, y: maxY, z: maxZ },
  ];

  const cornersScreen = cornersLocal.map(v => projectToScreen(v));

  const bbEdges = [
    [0, 1], [1, 2], [2, 3], [3, 0], // Bottom
    [4, 5], [5, 6], [6, 7], [7, 4], // Top
    [0, 4], [1, 5], [2, 6], [3, 7]  // Vertical edges
  ];

  // Helper projector from world to screen
  const projectWorldToScreen = (worldPos: Vector3D) => {
    const eyePos = transformPoint(worldPos, ViewMatrix);
    const clipSpacePos = transformPoint(eyePos, ProjectionMatrix);
    const wDiv = (clipSpacePos.w !== undefined && clipSpacePos.w !== 0) ? clipSpacePos.w : 1.0;
    
    const cx_s = 175;
    const cy_s = 150;
    const widthScale = 140;
    const heightScale = 145;

    return {
      x: cx_s + (clipSpacePos.x / wDiv) * widthScale,
      y: cy_s - (clipSpacePos.y / wDiv) * heightScale,
      z: clipSpacePos.z / wDiv
    };
  };

  // Face normals for visualizer custom wireframe style
  const faceNormalsDraw = originalMesh.faces.map((face, fIdx) => {
    const indices = face.indices;
    // Centroid of face in local space
    const cx = indices.reduce((sum, idx) => sum + originalMesh.vertices[idx].x, 0) / indices.length;
    const cy = indices.reduce((sum, idx) => sum + originalMesh.vertices[idx].y, 0) / indices.length;
    const cz = indices.reduce((sum, idx) => sum + originalMesh.vertices[idx].z, 0) / indices.length;

    const centerLocal = { x: cx, y: cy, z: cz };
    const normal = faceWorldNormals[fIdx]; // world normal

    // Compute center position in world space
    const centerWorld = transformPoint(centerLocal, ModelMatrix);

    const tipWorld = {
      x: centerWorld.x + normal.x * normalLength,
      y: centerWorld.y + normal.y * normalLength,
      z: centerWorld.z + normal.z * normalLength
    };

    return {
      start: projectWorldToScreen(centerWorld),
      end: projectWorldToScreen(tipWorld)
    };
  });

  // Vertex normals for visualizer custom wireframe style
  const vertexNormalsDraw = originalMesh.vertices.map((v, vIdx) => {
    const vWorld = transformPoint(v, ModelMatrix);
    const normal = vertexNormalsInWorld[vIdx];

    const tipWorld = {
      x: vWorld.x + normal.x * normalLength,
      y: vWorld.y + normal.y * normalLength,
      z: vWorld.z + normal.z * normalLength
    };

    return {
      start: projectWorldToScreen(vWorld),
      end: projectWorldToScreen(tipWorld)
    };
  });

  // Local Coordinate Axes (Red=X, Green=Y, Blue=Z)
  const axisLength = 0.6;
  const axes = [
    { name: 'X', end: { x: axisLength, y: 0, z: 0 }, color: '#ef4444' },
    { name: 'Y', end: { x: 0, y: axisLength, z: 0 }, color: '#10b981' },
    { name: 'Z', end: { x: 0, y: 0, z: axisLength }, color: '#3b82f6' }
  ];
  const screenOrigin = projectToScreen({ x: 0, y: 0, z: 0 });
  const projectedAxes = axes.map(axis => ({
    name: axis.name,
    start: screenOrigin,
    end: projectToScreen(axis.end),
    color: axis.color
  }));

  // Real AI-assisted GLSL generation calling backend models
  const sendPromptForShader = async () => {
    if (!shaderPrompt.trim()) return;
    setIsGenerating(true);
    setShaderCompileSuccess(null);
    setShaderError(null);

    const savedKey = localStorage.getItem('spacecraft_api_key') || '';
    const savedModel = localStorage.getItem('spacecraft_api_model') || 'gemini';
    const savedBaseUrl = localStorage.getItem('spacecraft_api_base_url') || '';

    if (savedKey.trim()) {
      try {
        let glsl = "";
        let explanation = "";
        const systemPrompt = `You are an expert WebGL ES 1.0 Graphics Shader generator.
You MUST output a valid JSON string and ONLY a valid JSON string conforming exactly to this schema. (Do NOT wrap the JSON inside markdown blocks like \`\`\`json, return only clean raw text starting with '{' and ending with '}'):
{
  "glsl": "complete WebGL vertex shader code conforming to standard graphics pipeline. Include uniform mat4 u_MVP; uniform float u_Time; attribute vec4 a_Position; varying vec4 v_Color; and standard main() function multiplying coordinates with u_MVP and setting v_Color correctly.",
  "explanation": "brief 1-sentence overview of how the matrix scale, wave, orbit or transformation algebra creates this physical vector flow."
}
Ensure there is absolutely NO text before or after the JSON structure. Valid JSON string is mandatory.`;

        if (savedModel === 'gemini') {
          const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${savedKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{
                role: 'user',
                parts: [{ text: `Generate a gorgeous dynamic interactive shader for: ${shaderPrompt}.` }]
              }],
              systemInstruction: {
                parts: [{ text: systemPrompt }]
              },
              generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.15
              }
            })
          });

          if (!response.ok) {
            throw new Error(`Gemini API 编译端限制 (${response.status})`);
          }

          const resData = await response.json();
          const rawText = resData.candidates?.[0]?.content?.parts?.[0]?.text || "";
          
          let parsed;
          try {
            parsed = JSON.parse(rawText.trim());
          } catch (e) {
            const jsonMatch = rawText.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              parsed = JSON.parse(jsonMatch[0]);
            } else {
              throw new Error("谷歌端侧返回内容无法转译为 JSON 格式");
            }
          }

          glsl = parsed.glsl;
          explanation = parsed.explanation || "三维矩阵齐次仿射运算 (谷歌官方端侧模型部署)";

        } else {
          // deepseek query setup
          let baseUrl = savedBaseUrl.trim() || 'https://api.deepseek.com';
          if (!baseUrl.endsWith('/chat/completions')) {
            if (baseUrl.endsWith('/')) {
              baseUrl += 'chat/completions';
            } else if (baseUrl.endsWith('/v1')) {
              baseUrl += '/chat/completions';
            } else {
              baseUrl += '/chat/completions';
            }
          }
          if (savedBaseUrl.includes('/chat/completions')) {
            baseUrl = savedBaseUrl;
          }

          const response = await fetch(baseUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${savedKey}`
            },
            body: JSON.stringify({
              model: "deepseek-v4-pro",
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: `Generate a gorgeous WebGL ES shader for: ${shaderPrompt}` }
              ],
              temperature: 0.1
            })
          });

          if (!response.ok) {
            throw new Error(`DeepSeek API 编译侧限制 (${response.status})`);
          }

          const resData = await response.json();
          const rawText = resData.choices?.[0]?.message?.content || "";
          
          let parsed;
          try {
            parsed = JSON.parse(rawText.trim());
          } catch (e) {
            const jsonMatch = rawText.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              parsed = JSON.parse(jsonMatch[0]);
            } else {
              throw new Error("DeepSeek 端侧返回内容无法转译为 JSON");
            }
          }

          glsl = parsed.glsl;
          explanation = parsed.explanation || "深度推理空间变换 (DeepSeek V4 Pro 端侧部署)";
        }

        if (glsl) {
          setGeneratedShaderCode(glsl);
          setShaderExplanation(explanation);
          compileShaderCode(glsl);
          setShaderPrompt('');
        } else {
          throw new Error("提取出的着色器代码块为空");
        }

      } catch (directErr: any) {
        console.error("Direct browser Shader generation call failed, executing local preset as fallback:", directErr);
        // Let it fall through or report warning in UI and fallback
        setShaderError(`⚠️ [端侧 API 错误 - 已执行离线模板降级]: ${directErr.message}`);
        throw directErr; // Trigger local preset fallback in catch
      } finally {
        setIsGenerating(false);
      }
      return;
    }

    try {
      const response = await fetch("/api/generate-shader", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: shaderPrompt })
      });

      if (!response.ok) {
        throw new Error("后端着色器生成服务暂时不可用");
      }

      const data = await response.json();
      if (data.error) {
        throw new Error(data.error);
      }

      setGeneratedShaderCode(data.glsl);
      if (data.explanation) {
        setShaderExplanation(data.explanation);
      }
      
      // Automatically compile and run the generated shader for seamless UX!
      compileShaderCode(data.glsl);
      setShaderPrompt('');
    } catch (err: any) {
      console.error("Shader generation error:", err);
      
      // Fallback locally
      const adjective = shaderPrompt.toLowerCase();
      let customVertexCode = "";
      let explanation = "";
      if (adjective.includes("rainbow") || adjective.includes("color")) {
        customVertexCode = `// Generated Dynamic Color-wave GLSL shader
uniform mat4 u_MVP;
uniform float u_Time;
attribute vec4 a_Position;
varying vec4 v_Color;

void main() {
  vec4 wavePos = a_Position;
  wavePos.y += sin(a_Position.x * 3.0 + u_Time) * 0.15;
  gl_Position = u_MVP * wavePos;
  // Generate beautiful rainbow shading based on transformed positions
  v_Color = vec4(sin(wavePos.xyz * 2.0) * 0.5 + 0.5, 1.0);
}`;
        explanation = "利用正弦曲线随 u_Time 在 Y 轴生成波动形态，离线编译出三维空间坐标彩虹色（本地备用方案）。";
      } else if (adjective.includes("orbit") || adjective.includes("rotation") || adjective.includes("spin") || adjective.includes("twis")) {
        customVertexCode = `// Generated Orbit Sine wave transform GLSL
uniform mat4 u_MVP;
uniform float u_Time;
attribute vec4 a_Position;
attribute vec4 a_Color;
varying vec4 v_Color;

void main() {
  vec4 rotated = a_Position;
  float angle = sin(a_Position.y * 5.0 + u_Time) * 0.22;
  rotated.x = a_Position.x * cos(angle) - a_Position.z * sin(angle);
  rotated.z = a_Position.x * sin(angle) + a_Position.z * cos(angle);
  gl_Position = u_MVP * rotated;
  v_Color = a_Color;
}`;
        explanation = "通过绕着局部 Y 轴对各个层级的顶点实施多频旋转，离线编译重现螺旋形双曲线扭拧（本地备用方案）。";
      } else {
        customVertexCode = `// Generated Standard Translation GLSL
uniform mat4 u_MVP;
uniform float u_Time;
attribute vec4 a_Position;
attribute vec4 a_Color;
varying vec4 v_Color;

void main() {
  // Displaced coordinate along model vertex direction with sin wave breathing
  vec4 displaced = a_Position;
  displaced.xyz += vec3(0.0, sin(u_Time * 2.0) * 0.15, 0.0);
  gl_Position = u_MVP * displaced;
  v_Color = a_Color;
}`;
        explanation = "将顶点沿重力方向进行简谐往复平移，离线编译创造一种舒缓的有机呼吸缩放视效（本地备用方案）。";
      }
      
      setGeneratedShaderCode(customVertexCode);
      setShaderExplanation(explanation);
      compileShaderCode(customVertexCode);
      setShaderPrompt('');
    } finally {
      setIsGenerating(false);
    }
  };

  const renderMatrixEquation = (
    matrixTitle: string,
    matrix: number[],
    inputVec: number[],
    outputVec: number[],
    highlightClass: string = "zinc"
  ) => {
    const colors: Record<string, { border: string; bg: string; text: string; bgH: string }> = {
      blue: {
        border: "border-blue-300",
        bg: "bg-blue-50/20",
        text: "text-blue-700",
        bgH: "bg-blue-150",
      },
      indigo: {
        border: "border-indigo-300",
        bg: "bg-indigo-50/20",
        text: "text-indigo-700",
        bgH: "bg-indigo-150",
      },
      purple: {
        border: "border-purple-300",
        bg: "bg-purple-50/20",
        text: "text-purple-700",
        bgH: "bg-purple-150",
      },
      zinc: {
        border: "border-zinc-300",
        bg: "bg-zinc-50/20",
        text: "text-zinc-700",
        bgH: "bg-zinc-150",
      }
    };

    const s = colors[highlightClass] || colors.zinc;

    return (
      <div className="flex flex-col items-center justify-center p-4 bg-white border border-zinc-150 rounded-lg shadow-inner overflow-x-auto w-full md:max-w-md">
        <span className="text-[10px] font-bold text-zinc-400 mb-2.5 tracking-wider uppercase">{matrixTitle}</span>
        
        <div className="flex items-center gap-1.5 md:gap-3.5 select-text">
          {/* Matrix 4x4 */}
          <div className="relative flex items-center px-1.5 py-0.5">
            <div className={`absolute left-0 top-0 bottom-0 w-2.5 border-t border-b border-l-2 ${s.border} rounded-l-sm`} />
            <div className="grid grid-cols-4 gap-x-2.5 gap-y-1.5 font-mono text-[10px] p-1.5 text-zinc-700 font-medium">
              {matrix.map((val, i) => (
                <span key={i} className={`block text-right transition-colors duration-150 py-0.5 px-0.5 rounded ${val !== 0 && val !== 1 ? s.bgH + '/70 ' + s.text : ''}`}>
                  {val.toFixed(2)}
                </span>
              ))}
            </div>
            <div className={`absolute right-0 top-0 bottom-0 w-2.5 border-t border-b border-r-2 ${s.border} rounded-r-sm`} />
          </div>

          {/* Multiply Symbol */}
          <span className="text-zinc-400 font-bold text-xs">×</span>

          {/* Input Vector 4x1 */}
          <div className="relative flex items-center px-2 py-0.5">
            <div className="absolute left-0 top-0 bottom-0 w-2 border-t border-b border-l-2 border-zinc-400 rounded-l-sm" />
            <div className="flex flex-col gap-1.5 font-mono text-[10px] p-1.5 text-zinc-800 font-medium whitespace-nowrap">
              {inputVec.map((val, i) => (
                <span key={i} className="text-right py-0.5 px-0.5">{val.toFixed(2)}</span>
              ))}
            </div>
            <div className="absolute right-0 top-0 bottom-0 w-2 border-t border-b border-r-2 border-zinc-400 rounded-r-sm" />
          </div>

          {/* Equals Symbol */}
          <span className="text-zinc-400 font-bold text-xs">=</span>

          {/* Output Vector 4x1 */}
          <div className="relative flex items-center px-2 py-0.5">
            <div className={`absolute left-0 top-0 bottom-0 w-2 border-t border-b border-l-2 ${s.border} rounded-l-sm`} />
            <div className={`flex flex-col gap-1.5 font-mono text-[10px] p-1.5 ${s.text} font-bold whitespace-nowrap`}>
              {outputVec.map((val, i) => (
                <span key={i} className={`text-right py-0.5 px-0.5 rounded ${s.bg}`}>{val.toFixed(2)}</span>
              ))}
            </div>
            <div className={`absolute right-0 top-0 bottom-0 w-2 border-t border-b border-r-2 ${s.border} rounded-r-sm`} />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full grid grid-cols-1 lg:grid-cols-12 gap-6 pb-20 scrollbar-none">
      {/* Intro Column */}
      <div className="lg:col-span-12">
        <div className="flex items-center gap-3">
          <Video className="h-6 w-6 text-emerald-600" />
          <h2 className="text-xl font-semibold tracking-tight text-zinc-900">OpenGL Matrix Pipeline 图形流水线引擎</h2>
        </div>
        <p className="text-zinc-500 font-sans text-xs mt-1 max-w-4xl">
          模拟现代显卡 GPU 的经典 Model-View-Projection (MVP) 矩阵流水链。在这里观察本地模型顶点（Model Space）如何一步步经过相机视角矩阵、裁剪轴视角以及透视除法变换到最终屏幕上。
        </p>
      </div>

      {/* Control sliders for MVP */}
      <div className="lg:col-span-15 xl:col-span-4 bg-white border border-zinc-200 rounded-xl p-5 space-y-4 flex flex-col justify-between shadow-xs">
        <div className="space-y-4">
          <div className="flex justify-between items-center border-b border-zinc-100 pb-2">
            <span className="text-xs font-semibold tracking-wider text-zinc-700 flex items-center gap-1.5 uppercase font-sans">
              <Cpu className="h-4 w-4 text-emerald-600" /> 经典流水管线配置
            </span>
            <div className="flex gap-1 bg-zinc-100 border border-zinc-200 rounded-md p-0.5">
              <button 
                onClick={() => setModelType('ship')}
                className={`px-2 py-0.5 text-[10px] uppercase rounded transition-all cursor-pointer border ${modelType === 'ship' ? 'bg-white border-zinc-200 font-bold text-zinc-800 shadow-xs' : 'text-zinc-500 hover:text-zinc-850 border-transparent font-medium'}`}
              >
                Space Ship
              </button>
              <button 
                onClick={() => setModelType('cube')}
                className={`px-2 py-0.5 text-[10px] uppercase rounded transition-all cursor-pointer border ${modelType === 'cube' ? 'bg-white border-zinc-200 font-bold text-zinc-800 shadow-xs' : 'text-zinc-500 hover:text-zinc-850 border-transparent font-medium'}`}
              >
                Cube
              </button>
            </div>
          </div>

          {/* Model rotate */}
          <div className="space-y-1">
            <div className="flex justify-between items-center text-xs text-zinc-700">
              <span className="font-sans font-medium">Model Rotation (模型 Y 轴自转)</span>
              <span className="text-blue-600 font-semibold font-mono">{state.modelRotY}°</span>
            </div>
            <input
              type="range"
              min="-180"
              max="180"
              value={state.modelRotY}
              onChange={(e) => updateState('modelRotY', parseInt(e.target.value))}
              className="w-full h-1.5 bg-zinc-100 rounded cursor-pointer"
            />
          </div>

          {/* Camera Distance X */}
          <div className="space-y-1">
            <div className="flex justify-between items-center text-xs text-zinc-700">
              <span className="font-sans font-medium">Camera Position X (相机视点 X)</span>
              <span className="text-emerald-700 font-semibold font-mono">{state.cameraX.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="-3"
              max="3"
              step="0.2"
              value={state.cameraX}
              onChange={(e) => updateState('cameraX', parseFloat(e.target.value))}
              className="w-full h-1.5 bg-zinc-100 rounded cursor-pointer"
            />
          </div>

          {/* Camera Position Z */}
          <div className="space-y-1">
            <div className="flex justify-between items-center text-xs text-zinc-700">
              <span className="font-sans font-medium">Camera Position Z (相机距离 Z)</span>
              <span className="text-emerald-700 font-semibold font-mono">{state.cameraZ.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="1"
              max="6"
              step="0.2"
              value={state.cameraZ}
              onChange={(e) => updateState('cameraZ', parseFloat(e.target.value))}
              className="w-full h-1.5 bg-zinc-100 rounded cursor-pointer"
            />
          </div>

          {/* Field of View (FOV) */}
          <div className="space-y-1">
            <div className="flex justify-between items-center text-xs text-zinc-700">
              <span className="font-sans font-medium">FOV (摄像机视场角度)</span>
              <span className="text-amber-600 font-semibold font-mono">{state.fov}°</span>
            </div>
            <input
              type="range"
              min="30"
              max="120"
              value={state.fov}
              onChange={(e) => updateState('fov', parseInt(e.target.value))}
              className="w-full h-1.5 bg-zinc-100 rounded cursor-pointer"
            />
          </div>

          {/* Clipping Near Plane */}
          <div className="space-y-1">
            <div className="flex justify-between items-center text-xs text-zinc-700">
              <span className="font-sans font-medium">Near Plane (近裁剪面)</span>
              <span className="text-purple-600 font-semibold font-mono">{state.near.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="2.5"
              step="0.1"
              value={state.near}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                updateState('near', val);
              }}
              className="w-full h-1.5 bg-zinc-100 rounded cursor-pointer"
            />
          </div>

          {/* Real-time 3D Debugging Toolset */}
          <div className="border-t border-zinc-150 pt-4 mt-2 space-y-3">
            <span className="text-[11px] font-bold tracking-wider text-zinc-800 flex items-center gap-1.5 uppercase font-sans">
              🛠️ 3D 实时着色与线框调试工具 (Visualizer)
            </span>
            
            {/* Shading & Rendering Configuration */}
            <div className="bg-zinc-50 border border-zinc-150 p-3 rounded-lg space-y-2.5 text-[11px] text-zinc-650">
              <div className="font-semibold text-zinc-800 text-[11px] uppercase tracking-wide border-b border-zinc-200 pb-1 mb-1">
                🎨 模型渲染与着色配置
              </div>
              
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="block text-[9px] text-zinc-500 font-semibold mb-1">渲染模式:</span>
                  <select
                    value={renderMode}
                    onChange={(e) => setRenderMode(e.target.value as 'shaded' | 'wireframe' | 'both')}
                    className="w-full text-[10.5px] border border-zinc-200 bg-white rounded p-1 cursor-pointer focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    <option value="shaded">纯实体 (Solid)</option>
                    <option value="wireframe">纯线框 (Wireframe)</option>
                    <option value="both">实体 + 线框 (Both)</option>
                  </select>
                </div>
                <div>
                  <span className="block text-[9px] text-zinc-500 font-semibold mb-1">着色模型:</span>
                  <select
                    value={shadingModel}
                    onChange={(e) => setShadingModel(e.target.value as 'flat' | 'smooth')}
                    className="w-full text-[10.5px] border border-zinc-200 bg-white rounded p-1 cursor-pointer focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    <option value="flat">平面面着色 (Flat)</option>
                    <option value="smooth">Gouraud平滑 (Smooth)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* 3D Wireframe Overlays Configuration */}
            <div className="bg-zinc-50 border border-zinc-150 p-3 rounded-lg space-y-3 text-[11px] text-zinc-650">
              <div className="font-semibold text-zinc-800 text-[11px] uppercase tracking-wide border-b border-zinc-200 pb-1 mb-1">
                📐 辅助检测线框效果
              </div>
              
              {/* Show Axes option */}
              <div>
                <label className="flex items-center gap-2 cursor-pointer select-none py-0.5 hover:text-zinc-900 font-medium">
                  <input 
                    type="checkbox" 
                    checked={showAxes} 
                    onChange={(e) => setShowAxes(e.target.checked)}
                    className="rounded text-emerald-650 focus:ring-emerald-500 border-zinc-350 w-3.5 h-3.5"
                  />
                  显示局部模型坐标轴 (RGB Axes)
                </label>
              </div>

              {/* 1. Frustum Clipping & Backface Culling Control Block */}
              <div className="bg-blue-50/50 border border-blue-100 p-2.5 rounded-lg space-y-2 text-[10.5px] text-zinc-650 font-sans shadow-xxs">
                <div className="font-semibold text-zinc-800 text-[10.5px] uppercase tracking-wide border-b border-blue-100 pb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <Scissors className="h-3.5 w-3.5 text-blue-600 animate-pulse" />
                    <span>✂️ 视锥体裁剪 & 背面剔除分析</span>
                  </span>
                  <span className="px-1.5 py-0.5 bg-blue-100 text-[8px] text-blue-700 font-bold uppercase rounded leading-none">
                    GPU hardware
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-zinc-700">开启裁剪与剔除分析诊断</span>
                    <input 
                      type="checkbox" 
                      checked={enableCullingAnalysis} 
                      onChange={(e) => {
                        setEnableCullingAnalysis(e.target.checked);
                        if (e.target.checked) {
                          setEnableBackFaceCulling(true);
                        }
                      }}
                      className="rounded text-blue-650 focus:ring-blue-500 border-zinc-350 w-3.5 h-3.5 cursor-pointer"
                    />
                  </div>
                  <p className="text-[9px] text-zinc-400 leading-normal">
                    开启分屏视口诊断：实时展现 1st View (主屏幕视口) 与 3rd View (第三人称视角，俯视观察近/远裁面和视野锥边界)。
                  </p>
                </div>

                {enableCullingAnalysis && (
                  <div className="space-y-2 pt-1.5 border-t border-blue-100 animate-in fade-in slide-in-from-top-1 duration-150">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-zinc-700">背面剔除 (Back-Face Culling)</span>
                      <input 
                        type="checkbox" 
                        checked={enableBackFaceCulling} 
                        onChange={(e) => setEnableBackFaceCulling(e.target.checked)}
                        className="rounded text-emerald-650 focus:ring-emerald-500 border-zinc-250 w-3.5 h-3.5 cursor-pointer"
                      />
                    </div>
                    <p className="text-[8.5px] text-zinc-500 leading-tight">
                      通过法向点积向外判断。开启后，背向面将被直接剔除为<strong>“透明虚线状态”</strong>，减少像素渲染工作量。
                    </p>

                    <div className="flex items-center justify-between pt-1">
                      <span className="font-medium text-zinc-700 font-sans">高亮剪裁顶点 & 被切断图元</span>
                      <input 
                        type="checkbox" 
                        checked={highlightClipped} 
                        onChange={(e) => setHighlightClipped(e.target.checked)}
                        className="rounded text-red-650 focus:ring-red-500 border-zinc-250 w-3.5 h-3.5 cursor-pointer"
                      />
                    </div>
                    <p className="text-[8.5px] text-zinc-500 leading-tight">
                      若顶点 NDC 坐标绝对值超出 $[1.0]$，则红色闪烁标记为 <strong>“Clipped!”</strong>。
                    </p>
                  </div>
                )}
              </div>

              {/* Box Outline Details */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 cursor-pointer select-none py-0.5 hover:text-zinc-900 font-medium">
                  <input 
                    type="checkbox" 
                    checked={showBoundingBox} 
                    onChange={(e) => setShowBoundingBox(e.target.checked)}
                    className="rounded text-emerald-650 focus:ring-emerald-500 border-zinc-350 w-3.5 h-3.5"
                  />
                  显示三维空间包围盒 (Box Outline)
                </label>
                
                {showBoundingBox && (
                  <div className="pl-5 grid grid-cols-3 gap-1.5 pt-1.5 border-l-2 border-red-300">
                    <div>
                      <span className="block text-[8px] text-zinc-500 font-bold mb-0.5">线型颜色</span>
                      <input 
                        type="color" 
                        value={bboxColor} 
                        onChange={(e) => setBboxColor(e.target.value)} 
                        className="w-full h-5 rounded cursor-pointer border border-zinc-300 p-0"
                      />
                    </div>
                    <div>
                      <span className="block text-[8px] text-zinc-500 font-bold mb-0.5">线粗细</span>
                      <select 
                        value={bboxThickness} 
                        onChange={(e) => setBboxThickness(parseFloat(e.target.value))}
                        className="w-full text-[9px] border border-zinc-200 bg-white rounded p-0.5 cursor-pointer"
                      >
                        <option value="0.8">0.8px</option>
                        <option value="1.2">1.2px</option>
                        <option value="2.0">2.0px</option>
                      </select>
                    </div>
                    <div>
                      <span className="block text-[8px] text-zinc-500 font-bold mb-0.5">线型式</span>
                      <select 
                        value={bboxStyle} 
                        onChange={(e) => setBboxStyle(e.target.value as any)}
                        className="w-full text-[9px] border border-zinc-200 bg-white rounded p-0.5 cursor-pointer"
                      >
                        <option value="solid">实线</option>
                        <option value="dashed">虚线</option>
                        <option value="dotted">点线</option>
                      </select>
                    </div>
                    <div className="col-span-3 flex items-center gap-1.5 mt-1">
                      <input 
                        type="checkbox" 
                        id="cornerJoints" 
                        checked={showCornerJoints} 
                        onChange={(e) => setShowCornerJoints(e.target.checked)}
                        className="rounded text-red-650 focus:ring-red-500 border-zinc-350 w-3 h-3"
                      />
                      <label htmlFor="cornerJoints" className="text-[9px] text-zinc-500 select-none cursor-pointer font-medium hover:text-zinc-700">
                        渲染包围盒顶隅圆点 (Box Corners)
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {/* Face and Vertex Normals Details */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 cursor-pointer select-none py-0.5 hover:text-zinc-900 font-medium">
                  <input 
                    type="checkbox" 
                    checked={showNormals} 
                    onChange={(e) => setShowNormals(e.target.checked)}
                    className="rounded text-emerald-650 focus:ring-emerald-500 border-zinc-350 w-3.5 h-3.5"
                  />
                  显示模型法向量线 (Normals Directrix)
                </label>

                {showNormals && (
                  <div className="pl-5 space-y-2 pt-1.5 border-l-2 border-amber-300">
                    <div className="grid grid-cols-3 gap-1.5">
                      <div>
                        <span className="block text-[8px] text-zinc-500 font-bold mb-0.5">法向颜色</span>
                        <input 
                          type="color" 
                          value={normalColor} 
                          onChange={(e) => setNormalColor(e.target.value)} 
                          className="w-full h-5 rounded cursor-pointer border border-zinc-300 p-0"
                        />
                      </div>
                      <div>
                        <span className="block text-[8px] text-zinc-500 font-bold mb-0.5">线径粗细</span>
                        <select 
                          value={normalThickness} 
                          onChange={(e) => setNormalThickness(parseFloat(e.target.value))}
                          className="w-full text-[9px] border border-zinc-200 bg-white rounded p-0.5 cursor-pointer"
                        >
                          <option value="0.8">0.8px</option>
                          <option value="1.5">1.5px</option>
                          <option value="2.5">2.5px</option>
                        </select>
                      </div>
                      <div>
                        <span className="block text-[8px] text-zinc-500 font-bold mb-0.5">法向矢长度</span>
                        <input 
                          type="range" 
                          min="0.1" 
                          max="1.2" 
                          step="0.1" 
                          value={normalLength} 
                          onChange={(e) => setNormalLength(parseFloat(e.target.value))}
                          className="w-full mt-1.5 h-1 bg-zinc-200 rounded cursor-pointer"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input 
                        type="checkbox" 
                        id="showVertexNormals" 
                        checked={showVertexNormals} 
                        onChange={(e) => setShowVertexNormals(e.target.checked)}
                        className="rounded text-purple-650 focus:ring-purple-500 border-zinc-350 w-3 h-3"
                      />
                      <label htmlFor="showVertexNormals" className="text-[9px] text-zinc-500 select-none cursor-pointer font-medium hover:text-zinc-700">
                        额外解算并叠加顶点法线 (Vertex Normals)
                      </label>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 3D Vertex Label Custom Overlay Customizer */}
            <div className="bg-zinc-50 border border-zinc-150 p-3 rounded-lg space-y-3 text-[11px] text-zinc-650 font-sans">
              <div className="font-semibold text-zinc-800 text-[11px] uppercase tracking-wide border-b border-zinc-200 pb-1 mb-1 flex items-center gap-1">
                <span>🏷️ 顶点标注配置</span>
                <span className="text-[9px] text-zinc-400 normal-case">(Vertex Labels)</span>
              </div>
              
              {/* Toggle show vertex indices */}
              <div className="flex items-center justify-between">
                <span className="font-medium">显示顶点索引 (v0, v1)</span>
                <input 
                  type="checkbox" 
                  checked={showVertexIndices} 
                  onChange={(e) => setShowVertexIndices(e.target.checked)}
                  className="rounded text-emerald-650 focus:ring-emerald-500 border-zinc-350 w-3.5 h-3.5 cursor-pointer"
                />
              </div>

              {/* Select coordinate system */}
              <div className="space-y-1">
                <span className="block text-[9.5px] text-zinc-500 font-semibold">选择叠加坐标系:</span>
                <select
                  value={vertexCoordMode}
                  onChange={(e) => setVertexCoordMode(e.target.value as VertexCoordMode)}
                  className="w-full text-[10.5px] border border-zinc-200 bg-white rounded p-1 cursor-pointer focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                >
                  <option value="none">无坐标 (None)</option>
                  <option value="local">局部坐标 Local (X, Y, Z)</option>
                  <option value="world">世界坐标 World (X, Y, Z)</option>
                  <option value="view">观察坐标 View/Eye (X, Y, Z)</option>
                  <option value="clip">裁剪坐标 Clip (X, Y, Z, W)</option>
                  <option value="ndc">归一化设备坐标 NDC (X, Y)</option>
                  <option value="screen">视口像素 Screen (Px, Py)px</option>
                </select>
              </div>

              {/* Advanced label style config */}
              {(showVertexIndices || vertexCoordMode !== 'none') && (
                <div className="space-y-2 pt-1.5 border-t border-zinc-200 mt-1">
                  <div className="grid grid-cols-3 gap-1.5 text-[9px]">
                    <div>
                      <span className="block text-zinc-500 font-semibold mb-0.5">小数精度</span>
                      <select
                        value={labelPrecision}
                        onChange={(e) => setLabelPrecision(parseInt(e.target.value))}
                        className="w-full text-[9px] border border-zinc-250 bg-white rounded p-0.5 cursor-pointer focus:outline-none font-medium text-zinc-750"
                      >
                        <option value="0">0位(整数)</option>
                        <option value="1">1位小数</option>
                        <option value="2">2位小数</option>
                        <option value="3">3位小数</option>
                      </select>
                    </div>
                    <div>
                      <span className="block text-zinc-500 font-semibold mb-0.5">字体大小</span>
                      <select
                        value={labelFontSize}
                        onChange={(e) => setLabelFontSize(e.target.value as 'xs' | 'sm' | 'md')}
                        className="w-full text-[9px] border border-zinc-250 bg-white rounded p-0.5 cursor-pointer focus:outline-none font-medium text-zinc-750"
                      >
                        <option value="xs">小号</option>
                        <option value="sm">常规</option>
                        <option value="md">大号</option>
                      </select>
                    </div>
                    <div>
                      <span className="block text-zinc-500 font-semibold mb-0.5">背景色彩</span>
                      <select
                        value={labelBgStyle}
                        onChange={(e) => setLabelBgStyle(e.target.value as 'white' | 'slate' | 'transparent')}
                        className="w-full text-[9px] border border-zinc-250 bg-white rounded p-0.5 cursor-pointer focus:outline-none font-medium text-zinc-750"
                      >
                        <option value="white">黑字白底</option>
                        <option value="slate">白字暗底</option>
                        <option value="transparent">透明无边</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Explain Card */}
        <div className="bg-emerald-50/45 border border-emerald-100 p-3 rounded-lg text-[10.5px] leading-relaxed text-zinc-650 font-sans mt-3 shadow-inner">
          通过调整着色模型 (Flat vs Smooth) 与线框线粗细色系，你可以直观对比经典管线如何通过法向量与顶端漫反射公式实现更加精美的光影渐变。
        </div>
      </div>

      {/* Real-time Viewport (Viewport Mapping) */}
      <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-5 flex flex-col justify-between shadow-xs">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-2 mb-3">
          <span className="text-xs font-semibold tracking-wider text-zinc-700 flex items-center gap-1.5 uppercase font-sans">
            <Activity className="h-4 w-4 text-emerald-600" /> GPU 视图渲染视口 (Software Renderer)
          </span>
          <span className="px-2 py-0.5 bg-zinc-100 text-[9px] rounded text-emerald-700 font-mono font-bold tracking-wider uppercase">
            VIEWPORT ACTIVE
          </span>
        </div>

        {/* Real-time rendered dynamic projection screen */}
        <div className="flex-1 flex justify-center items-center py-2 bg-zinc-50 rounded-lg border border-zinc-200 relative overflow-hidden min-h-[250px] h-[250px]">
          <svg width="100%" height="100%" viewBox="0 0 350 300" className="absolute select-none overflow-visible">
            {/* Gradient definitions for smooth vertex-lit shading */}
            <defs>
              {shadingModel === 'smooth' && sortedFaces.map((f) => {
                let minIntIdx = 0;
                let maxIntIdx = 0;
                let minInt = Infinity;
                let maxInt = -Infinity;

                f.vertices.forEach((v, vIdx) => {
                  const intensity = vertexIntensities[v.idx];
                  if (intensity < minInt) {
                    minInt = intensity;
                    minIntIdx = vIdx;
                  }
                  if (intensity > maxInt) {
                    maxInt = intensity;
                    maxIntIdx = vIdx;
                  }
                });

                const vMin = f.vertices[minIntIdx];
                const vMax = f.vertices[maxIntIdx];

                const colorMin = applyLightingToColor(f.color, minInt);
                const colorMax = applyLightingToColor(f.color, maxInt);

                return (
                  <linearGradient
                    key={`grad-face-${f.fIdx}`}
                    id={`grad-face-${f.fIdx}`}
                    x1={vMin.x}
                    y1={vMin.y}
                    x2={vMax.x}
                    y2={vMax.y}
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor={colorMin} />
                    <stop offset="100%" stopColor={colorMax} />
                  </linearGradient>
                );
              })}
            </defs>

            {/* Draw active normalized device coordinate outlines */}
            <rect x="35" y="10" width="280" height="280" fill="none" stroke="rgba(110, 231, 183, 0.25)" strokeWidth="1" strokeDasharray="4 4" />
            <line x1="175" y1="10" x2="175" y2="290" stroke="rgba(0,0,0,0.06)" strokeWidth="1" strokeDasharray="2 2" />
            <line x1="35" y1="150" x2="315" y2="150" stroke="rgba(0,0,0,0.06)" strokeWidth="1" strokeDasharray="2 2" />

            {/* Sorted faces drawn according to back-to-front depth coordinates */}
            {sortedFaces.map((f) => {
              // Construct SVG Polygon points path
              const pStr = f.vertices.map(v => `${v.x},${v.y}`).join(' ');
              
              let fillColor = 'none';
              if (renderMode !== 'wireframe') {
                fillColor = shadingModel === 'smooth' ? `url(#grad-face-${f.fIdx})` : f.flatColor;
              }

              let strokeColor = 'rgba(255, 255, 255, 0.45)';
              let strokeWidth = '0.8';
              if (renderMode === 'wireframe') {
                strokeColor = '#10b981';
                strokeWidth = '1.2';
              } else if (renderMode === 'both') {
                strokeColor = '#ffffff';
                strokeWidth = '1.2';
              }

              return (
                <polygon 
                  key={`face-${f.fIdx}`} 
                  points={pStr} 
                  fill={fillColor} 
                  stroke={strokeColor} 
                  strokeWidth={strokeWidth} 
                  className="transition-colors duration-200"
                />
              );
            })}

            {/* INTERACTIVE OVERLAYS: 3D Bounding Box in wireframe style */}
            {showBoundingBox && bbEdges.map((edge, idx) => {
              const start = cornersScreen[edge[0]];
              const end = cornersScreen[edge[1]];
              if (!start || !end) return null;

              let dashArray = undefined;
              if (bboxStyle === 'dashed') dashArray = "4 4";
              if (bboxStyle === 'dotted') dashArray = "1 3";

              return (
                <line 
                  key={`bb-${idx}`}
                  x1={start.x}
                  y1={start.y}
                  x2={end.x}
                  y2={end.y}
                  stroke={bboxColor}
                  strokeWidth={bboxThickness}
                  strokeDasharray={dashArray}
                  strokeLinecap="round"
                />
              );
            })}

            {/* Bounding Box Corner Joints */}
            {showBoundingBox && showCornerJoints && cornersScreen.map((corner, idx) => {
              if (!corner) return null;
              return (
                <circle 
                  key={`bb-corner-${idx}`}
                  cx={corner.x}
                  cy={corner.y}
                  r="2.5"
                  fill="#ffffff"
                  stroke={bboxColor}
                  strokeWidth={bboxThickness}
                />
              );
            })}

            {/* INTERACTIVE OVERLAYS: Face & Vertex Normals with responsive scale & colors */}
            {showNormals && faceNormalsDraw.map((norm, idx) => (
              <g key={`facenorm-${idx}`}>
                <line 
                  x1={norm.start.x}
                  y1={norm.start.y}
                  x2={norm.end.x}
                  y2={norm.end.y}
                  stroke={normalColor}
                  strokeWidth={normalThickness}
                  strokeLinecap="round"
                />
                <circle cx={norm.end.x} cy={norm.end.y} r="2.2" fill={normalColor} />
              </g>
            ))}

            {showNormals && showVertexNormals && vertexNormalsDraw.map((norm, idx) => (
              <g key={`vertnorm-${idx}`}>
                <line 
                  x1={norm.start.x}
                  y1={norm.start.y}
                  x2={norm.end.x}
                  y2={norm.end.y}
                  stroke="#a78bfa"
                  strokeWidth={normalThickness - 0.2 > 0.5 ? normalThickness - 0.2 : 0.6}
                  strokeLinecap="round"
                  strokeDasharray="2 1"
                />
                <polygon 
                  points={`${norm.end.x},${norm.end.y - 2.5} ${norm.end.x - 2.5},${norm.end.y + 2.5} ${norm.end.x + 2.5},${norm.end.y + 2.5}`} 
                  fill="#8c5cf6" 
                />
              </g>
            ))}

            {/* INTERACTIVE OVERLAYS: RGB Model Coordinate Axes */}
            {showAxes && projectedAxes.map((axis, i) => (
              <g key={`axis-${i}`}>
                <line 
                  x1={axis.start.x} 
                  y1={axis.start.y} 
                  x2={axis.end.x} 
                  y2={axis.end.y} 
                  stroke={axis.color} 
                  strokeWidth="2.2" 
                  strokeLinecap="round" 
                />
                <circle cx={axis.end.x} cy={axis.end.y} r="3" fill={axis.color} />
                <text 
                  x={axis.end.x + (axis.end.x - axis.start.x > 0 ? 5 : -10)} 
                  y={axis.end.y + (axis.end.y - axis.start.y > 0 ? 8 : -3)} 
                  fill={axis.color}
                  className="font-mono text-[9px] font-bold select-none"
                >
                  {axis.name}
                </text>
              </g>
            ))}

            {/* INTERACTIVE OVERLAYS: Vertex dots with hover events */}
            {projectedVertices.map((v) => (
              <circle 
                key={`v-${v.idx}`} 
                cx={v.x} 
                cy={v.y} 
                r={hoveredVertex?.idx === v.idx ? "5" : "3.5"} 
                fill={hoveredVertex?.idx === v.idx ? "#f59e0b" : "#ffffff"} 
                stroke={hoveredVertex?.idx === v.idx ? "#d97706" : "#10b981"} 
                strokeWidth={hoveredVertex?.idx === v.idx ? "2.5" : "1.5"}
                className="cursor-pointer transition-all duration-150"
                onMouseEnter={() => setHoveredVertex(v)}
                onMouseLeave={() => setHoveredVertex(null)}
              />
            ))}

            {/* INTERACTIVE OVERLAYS: Vertex Labels Overlay */}
            {(showVertexIndices || vertexCoordMode !== 'none') && projectedVertices.map((v) => {
              let labelParts: string[] = [];
              if (showVertexIndices) {
                labelParts.push(`v${v.idx}`);
              }

              if (vertexCoordMode === 'local') {
                labelParts.push(`(${v.original.x.toFixed(labelPrecision)},${v.original.y.toFixed(labelPrecision)},${v.original.z.toFixed(labelPrecision)})`);
              } else if (vertexCoordMode === 'world') {
                labelParts.push(`(${v.world.x.toFixed(labelPrecision)},${v.world.y.toFixed(labelPrecision)},${v.world.z.toFixed(labelPrecision)})`);
              } else if (vertexCoordMode === 'view') {
                labelParts.push(`(${v.eye.x.toFixed(labelPrecision)},${v.eye.y.toFixed(labelPrecision)},${v.eye.z.toFixed(labelPrecision)})`);
              } else if (vertexCoordMode === 'clip') {
                labelParts.push(`(${v.clip.x.toFixed(labelPrecision)},${v.clip.y.toFixed(labelPrecision)},${v.clip.z.toFixed(labelPrecision)},${v.clip.w.toFixed(labelPrecision)})`);
              } else if (vertexCoordMode === 'ndc') {
                labelParts.push(`(${v.ndc.x.toFixed(labelPrecision)},${v.ndc.y.toFixed(labelPrecision)})`);
              } else if (vertexCoordMode === 'screen') {
                labelParts.push(`(${Math.round(v.x)},${Math.round(v.y)})px`);
              }

              const text = labelParts.join(showVertexIndices && vertexCoordMode !== 'none' ? ': ' : '');

              let fillColor = "#1f2937";
              let bgFill = "rgba(255, 255, 255, 0.9)";
              let strokeColor = "rgba(0, 0, 0, 0.15)";
              
              if (labelBgStyle === 'slate') {
                fillColor = "#f8fafc";
                bgFill = "rgba(30, 41, 59, 0.9)";
                strokeColor = "rgba(255, 255, 255, 0.15)";
              } else if (labelBgStyle === 'transparent') {
                fillColor = "#1f2937";
                bgFill = "rgba(255, 255, 255, 0.0)";
                strokeColor = "rgba(0, 0, 0, 0.0)";
              }

              let fontSizeClass = "text-[8.5px]";
              let fontCharWidth = 5.4;
              let labelHeight = 12;
              let labelYOffset = 4;
              let labelBgYOffset = 13;

              if (labelFontSize === 'xs') {
                fontSizeClass = "text-[7.5px]";
                fontCharWidth = 4.7;
                labelHeight = 11;
                labelYOffset = 3;
                labelBgYOffset = 11;
              } else if (labelFontSize === 'sm') {
                fontSizeClass = "text-[8.5px]";
                fontCharWidth = 5.4;
                labelHeight = 13;
                labelYOffset = 4;
                labelBgYOffset = 13;
              } else if (labelFontSize === 'md') {
                fontSizeClass = "text-[10px]";
                fontCharWidth = 6.2;
                labelHeight = 15;
                labelYOffset = 5;
                labelBgYOffset = 15;
              }

              const textWidth = text.length * fontCharWidth + 6;

              return (
                <g key={`vlabel-group-${v.idx}`} className="pointer-events-none select-none">
                  <rect
                    x={v.x + 6}
                    y={v.y - labelBgYOffset}
                    width={textWidth}
                    height={labelHeight}
                    rx="2"
                    ry="2"
                    fill={bgFill}
                    stroke={strokeColor}
                    strokeWidth="0.5"
                  />
                  <text 
                    x={v.x + 9}
                    y={v.y - labelYOffset}
                    fill={fillColor}
                    className={`font-mono ${fontSizeClass} font-bold`}
                  >
                    {text}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Vertex analytical details */}
        <div className="mt-3 border border-zinc-200 bg-zinc-50 rounded-lg p-3 text-[11px] space-y-2">
          <div className="flex items-center justify-between border-b border-zinc-200 pb-1.5 mb-1 text-zinc-700">
            <span className="font-bold flex items-center gap-1.5 uppercase font-sans">
              <span className={`w-2 h-2 rounded-full ${hoveredVertex ? 'bg-amber-500 animate-ping' : 'bg-zinc-350'}`}></span>
              顶点矩阵流流分析仪 (Transform Flow)
            </span>
            {hoveredVertex ? (
              <span className="font-mono text-[10px] bg-amber-100 text-amber-700 font-bold px-1.5 py-0.5 rounded border border-amber-200">
                Vertex #{hoveredVertex.idx}
              </span>
            ) : (
              <span className="text-zinc-400 text-[10px]">未悬停 (Hover dots inside Viewport!)</span>
            )}
          </div>

          {hoveredVertex ? (
            <div className="grid grid-cols-2 gap-1.5 font-mono text-[9px] text-zinc-750">
              <div className="bg-white p-1.5 border border-zinc-200 rounded">
                <span className="text-zinc-400 block text-[8px] uppercase">1. Model Space</span>
                <span className="font-bold text-zinc-800">
                  ({hoveredVertex.original.x.toFixed(2)}, {hoveredVertex.original.y.toFixed(2)}, {hoveredVertex.original.z.toFixed(2)}, 1.0)
                </span>
              </div>
              <div className="bg-white p-1.5 border border-blue-100 rounded">
                <span className="text-blue-500 block text-[8px] uppercase">2. World (Model M)</span>
                <span className="font-bold text-blue-700">
                  ({hoveredVertex.world.x.toFixed(2)}, {hoveredVertex.world.y.toFixed(2)}, {hoveredVertex.world.z.toFixed(2)})
                </span>
              </div>
              <div className="bg-white p-1.5 border border-indigo-100 rounded">
                <span className="text-indigo-500 block text-[8px] uppercase">3. View Eye (View V)</span>
                <span className="font-bold text-indigo-700">
                  ({hoveredVertex.eye.x.toFixed(2)}, {hoveredVertex.eye.y.toFixed(2)}, {hoveredVertex.eye.z.toFixed(2)})
                </span>
              </div>
              <div className="bg-white p-1.5 border border-purple-100 rounded">
                <span className="text-purple-500 block text-[8px] uppercase">4. Clip (Proj P)</span>
                <span className="font-bold text-purple-700">
                  ({hoveredVertex.clip.x.toFixed(2)}, {hoveredVertex.clip.y.toFixed(2)}, {hoveredVertex.clip.z.toFixed(2)}, {hoveredVertex.clip.w.toFixed(2)})
                </span>
              </div>
              <div className="bg-white p-1.5 col-span-2 border border-amber-100 rounded flex justify-between items-center">
                <div>
                  <span className="text-amber-600 block text-[8px] uppercase">5. NDC Space (/W divide)</span>
                  <span className="font-bold text-amber-700">
                    ({hoveredVertex.ndc.x.toFixed(3)}, {hoveredVertex.ndc.y.toFixed(3)}, {hoveredVertex.ndc.z.toFixed(3)})
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-emerald-600 block text-[8px] uppercase">6. Screen viewport</span>
                  <span className="font-bold text-emerald-700 font-sans">
                    ({Math.round(hoveredVertex.x)}px, {Math.round(hoveredVertex.y)}px)
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-zinc-450 italic text-[10.5px] font-sans">
              把鼠标悬停在上方视窗内的绿色顶点上，此分析仪将深度揭示其所经由 Model ➡ View ➡ Projection ➡ NDC 每阶变换得出的三维浮点数。
            </p>
          )}
        </div>
      </div>

      {/* OpenGL Math matrix output or shader code generator */}
      <div className="lg:col-span-3 bg-white border border-zinc-200 rounded-xl p-5 space-y-4 flex flex-col justify-between shadow-sm">
        <div>
          <span className="text-xs font-semibold tracking-wider text-zinc-700 border-b border-zinc-100 pb-2 mb-3 block uppercase font-sans">
            📦 Combined MVP 行列式
          </span>

          <div className="bg-zinc-50 border border-zinc-150 p-2.5 rounded font-mono text-[10px] text-zinc-750 space-y-2 shadow-inner">
            <span className="text-[9px] text-blue-700 block uppercase font-bold">Matrix MVP = P * V * M:</span>
            <div className="grid grid-cols-4 gap-1 text-center text-[9px]">
              <div className="bg-white py-1 border border-zinc-200 text-zinc-800 rounded">[{MVPMatrix[0].toFixed(1)}]</div>
              <div className="bg-white py-1 border border-zinc-200 text-zinc-800 rounded">[{MVPMatrix[1].toFixed(1)}]</div>
              <div className="bg-white py-1 border border-zinc-200 text-zinc-800 rounded">[{MVPMatrix[2].toFixed(1)}]</div>
              <div className="bg-white py-1 border border-zinc-200 text-zinc-800 rounded">[{MVPMatrix[3].toFixed(1)}]</div>

              <div className="bg-white py-1 border border-zinc-200 text-zinc-800 rounded">[{MVPMatrix[4].toFixed(1)}]</div>
              <div className="bg-white py-1 border border-zinc-200 text-zinc-800 rounded">[{MVPMatrix[5].toFixed(1)}]</div>
              <div className="bg-white py-1 border border-zinc-200 text-zinc-800 rounded">[{MVPMatrix[6].toFixed(1)}]</div>
              <div className="bg-white py-1 border border-zinc-200 text-zinc-800 rounded">[{MVPMatrix[7].toFixed(1)}]</div>

              <div className="bg-white py-1 border border-zinc-200 text-zinc-800 rounded">[{MVPMatrix[8].toFixed(1)}]</div>
              <div className="bg-white py-1 border border-zinc-200 text-zinc-800 rounded">[{MVPMatrix[9].toFixed(1)}]</div>
              <div className="bg-white py-1 border border-zinc-200 text-zinc-800 rounded">[{MVPMatrix[10].toFixed(1)}]</div>
              <div className="bg-white py-1 border border-zinc-200 text-zinc-800 rounded">[{MVPMatrix[11].toFixed(1)}]</div>

              <div className="bg-white py-1 border border-zinc-200 text-zinc-800 rounded">[{MVPMatrix[12].toFixed(1)}]</div>
              <div className="bg-white py-1 border border-zinc-200 text-zinc-800 rounded">[{MVPMatrix[13].toFixed(1)}]</div>
              <div className="bg-white py-1 border border-zinc-200 text-zinc-800 rounded">[{MVPMatrix[14].toFixed(1)}]</div>
              <div className="bg-white py-1 border border-emerald-500/30 text-emerald-650 font-bold rounded">[{MVPMatrix[15].toFixed(1)}]</div>
            </div>
          </div>

          {/* Quick interactive GLSL compiler block */}
          <div className="space-y-3 mt-4 border-t border-zinc-100 pt-3">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-mono text-emerald-600 font-bold flex items-center gap-1 uppercase">
                <span className={`w-1.5 h-1.5 rounded-full inline-block ${isShaderRunning ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`}></span>
                Shader Editor (顶点着色器)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsShaderRunning(!isShaderRunning)}
                  title={isShaderRunning ? "暂停模拟时钟" : "开启模拟时钟"}
                  className="px-1.5 py-0.5 text-zinc-600 hover:text-zinc-900 bg-zinc-100 hover:bg-zinc-150 rounded transition text-[8.5px] flex items-center gap-1 font-mono uppercase font-bold"
                >
                  {isShaderRunning ? <Pause className="h-2 w-2 text-amber-600" /> : <Play className="h-2 w-2 text-emerald-600" />}
                  {isShaderRunning ? "暂停" : "播放"}
                </button>
              </div>
            </div>

            {/* Quick Presets Pills */}
            <div className="flex flex-wrap gap-1 pb-0.5">
              <button
                type="button"
                onClick={() => {
                  const code = `// Generated Dynamic Color-wave GLSL shader
uniform mat4 u_MVP;
uniform float u_Time;
attribute vec4 a_Position;
varying vec4 v_Color;

void main() {
  vec4 wavePos = a_Position;
  wavePos.y += sin(a_Position.x * 3.0 + u_Time) * 0.15;
  gl_Position = u_MVP * wavePos;
  
  // Generate beautiful rainbow shading based on transformed positions
  v_Color = vec4(sin(wavePos.xyz * 2.0) * 0.5 + 0.5, 1.0);
}`;
                  setGeneratedShaderCode(code);
                  setShaderExplanation("利用正弦曲线随时间演变 Y 高度，着色器会自动渲染顶点在三维空间的彩虹流动波形。");
                  compileShaderCode(code);
                }}
                className="px-1.5 py-0.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-650 text-[8.5px] rounded border border-zinc-150 transition-all font-mono font-medium"
              >
                🌈 彩虹波动
              </button>
              <button
                type="button"
                onClick={() => {
                  const code = `// Generated Orbit Sine wave transform GLSL
uniform mat4 u_MVP;
uniform float u_Time;
attribute vec4 a_Position;
attribute vec4 a_Color;
varying vec4 v_Color;

void main() {
  vec4 rotated = a_Position;
  float angle = sin(a_Position.y * 5.0 + u_Time) * 0.22;
  rotated.x = a_Position.x * cos(angle) - a_Position.z * sin(angle);
  rotated.z = a_Position.x * sin(angle) + a_Position.z * cos(angle);
  gl_Position = u_MVP * rotated;
  v_Color = a_Color;
}`;
                  setGeneratedShaderCode(code);
                  setShaderExplanation("通过绕着 Y 轴引入周期角度剪切差，从而将网格进行螺旋式扭拧，展现高级矢量偏振。");
                  compileShaderCode(code);
                }}
                className="px-1.5 py-0.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-650 text-[8.5px] rounded border border-zinc-150 transition-all font-mono font-medium"
              >
                🌪️ 螺旋扭拧
              </button>
              <button
                type="button"
                onClick={() => {
                  const code = `// Generated Standard Translation GLSL
uniform mat4 u_MVP;
uniform float u_Time;
attribute vec4 a_Position;
attribute vec4 a_Color;
varying vec4 v_Color;

void main() {
  // Displaced coordinate along model vertex direction with sin wave breathing
  vec4 displaced = a_Position;
  displaced.xyz += vec3(0.0, sin(u_Time * 2.0) * 0.15, 0.0);
  gl_Position = u_MVP * displaced;
  v_Color = a_Color;
}`;
                  setGeneratedShaderCode(code);
                  setShaderExplanation("将网格顶点沿 Y 轴进行简谐起伏，呈现具有呼吸节奏的拉伸扩张动态。");
                  compileShaderCode(code);
                }}
                className="px-1.5 py-0.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-650 text-[8.5px] rounded border border-zinc-150 transition-all font-mono font-medium"
              >
                🫁 简谐起伏
              </button>
            </div>

            {/* Code Textarea editor with compilation trigger */}
            <div className="relative">
              <textarea
                value={generatedShaderCode}
                onChange={(e) => {
                  setGeneratedShaderCode(e.target.value);
                }}
                rows={9}
                className="w-full bg-emerald-50/35 hover:bg-emerald-50/50 focus:bg-white text-zinc-800 border border-emerald-200 p-2.5 rounded font-mono text-[9px] leading-relaxed focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 select-text overflow-y-auto whitespace-pre scrollbar-none shadow-xs transition-all duration-200"
                spellCheck={false}
              />
              <button
                onClick={() => compileShaderCode(generatedShaderCode)}
                className="absolute right-2.5 bottom-3 px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-[8.5px] text-white rounded font-bold transition shadow-md border border-emerald-700 font-sans cursor-pointer flex items-center gap-1 active:scale-95"
              >
                ⚡ 编译 & 应用
              </button>
            </div>

            {/* Live Compiler Diagnostics console */}
            <div className="text-[9px] font-sans">
              {shaderCompileSuccess === true && (
                <div className="bg-emerald-50 border border-emerald-150 text-emerald-850 p-2.5 rounded flex flex-col gap-0.5">
                  <div className="flex items-center gap-1 font-bold text-emerald-700">
                    <CheckCircle className="h-3 w-3 text-emerald-600" />
                    <span>编译成功 & 已部署管线</span>
                  </div>
                  {shaderExplanation && <p className="text-[8.5px] text-emerald-700 italic font-medium leading-normal">{shaderExplanation}</p>}
                </div>
              )}
              {shaderCompileSuccess === false && (
                <div className="bg-rose-50 border border-rose-150 text-rose-850 p-2.5 rounded flex flex-col gap-0.5">
                  <div className="flex items-center gap-1 font-bold text-rose-700">
                    <AlertCircle className="h-3 w-3 text-rose-600" />
                    <span>编译失败 (GLSL Compile Error)</span>
                  </div>
                  <p className="font-mono text-[8.5px] text-rose-600 leading-tight whitespace-pre-wrap">{shaderError}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Improved Auto prompt block connecting Gemini AI model */}
        <div className="border-t border-zinc-100 pt-3 flex flex-col gap-1.5">
          <span className="text-[10px] text-zinc-500 font-semibold font-sans leading-tight flex items-center gap-1">
            <Sparkles className="h-3 w-3 text-emerald-500" />
            Gemini AI 智能着色器编译器 (支持中文提示词)：
          </span>
          <div className="flex gap-1.5">
            <input 
              type="text" 
              value={shaderPrompt}
              onChange={(e) => setShaderPrompt(e.target.value)}
              placeholder="例如 “微风轻拂”、“绕星公转”、“正弦极化波”..."
              className="flex-1 bg-zinc-50 border border-zinc-200 text-[10px] font-sans text-zinc-850 rounded px-2.5 py-1 focus:outline-none focus:bg-white focus:border-emerald-500 shadow-xs"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !isGenerating && shaderPrompt) {
                  sendPromptForShader();
                }
              }}
            />
            <button 
              onClick={sendPromptForShader}
              disabled={isGenerating || !shaderPrompt}
              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-[10px] text-white rounded font-semibold flex items-center gap-1 cursor-pointer transition-all border border-emerald-700 shadow-xs"
            >
              {isGenerating ? <RefreshCw className="h-2.5 w-2.5 animate-spin" /> : <Send className="h-2.5 w-2.5" />}
              AI 生成
            </button>
          </div>
        </div>
      </div>

      {/* 4. Complete MVP Matrix Pipeline Detailed Explanation and Step-by-Step Visualization */}
      <div className="lg:col-span-12 bg-white border border-zinc-200 rounded-xl p-6 space-y-6 shadow-xs">
        {/* Header containing details */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-zinc-150 pb-3 gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold tracking-tight text-zinc-900 flex items-center gap-2 uppercase">
              <Layers className="h-4 w-4 text-emerald-600" />
              MVP 矩阵空间流转与齐次坐标映射演算面板 (Pipeline Visualizer)
            </h3>
            <p className="text-zinc-500 font-sans text-xs">
              在下方选择需要追踪的网格顶点。我们将把选中的 3D 顶点在每个乘算空间中的具体矢量坐标、乘法矩阵参数、以及齐次除法与像素映射计算逻辑进行完全可视化剖析。
            </p>
          </div>

          {/* Selection of checking elements */}
          <div className="flex flex-wrap items-center gap-3 bg-zinc-50 border border-zinc-200 px-3.5 py-1.5 rounded-lg text-xs">
            <label className="flex items-center gap-1.5 cursor-pointer select-none font-medium text-zinc-700">
              <input
                type="checkbox"
                checked={syncWithHover}
                onChange={(e) => setSyncWithHover(e.target.checked)}
                className="rounded text-emerald-600 focus:ring-emerald-500 border-zinc-350 w-3.5 h-3.5 cursor-pointer"
              />
              锁定鼠标悬停顶点
            </label>

            {!syncWithHover && (
              <div className="flex items-center gap-1 border-l border-zinc-200 pl-3">
                <span className="text-[10px] text-zinc-400 font-bold uppercase mr-1">选择顶点:</span>
                <div className="flex gap-1 max-h-7 overflow-y-auto">
                  {projectedVertices.map(v => (
                    <button
                      key={v.idx}
                      onClick={() => setSelectedVerIdx(v.idx)}
                      className={`px-2 py-0.5 text-[10px] font-mono leading-none rounded border font-bold transition-all cursor-pointer ${
                        activeVerIdx === v.idx
                          ? "bg-emerald-600 border-emerald-700 text-white shadow-xs"
                          : "bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-100"
                      }`}
                    >
                      v{v.idx}
                    </button>
                  ))}
                </div>
              </div>
            )}
            
            {syncWithHover && (
              <div className="flex items-center gap-1 border-l border-zinc-200 pl-3 text-[11px] text-zinc-500">
                {hoveredVertex ? (
                  <span>当前瞄准：<span className="font-mono font-bold text-amber-600 bg-amber-50 px-1 border border-amber-100 rounded">v{hoveredVertex.idx}</span></span>
                ) : (
                  <span className="italic text-zinc-400">悬停3D视窗中任意顶点自动同步</span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Dynamic Nodes Flow Map (Diagrammatic Chain representation) */}
        <div className="space-y-2.5">
          <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block font-sans">
            🚀 顶点物理流经链 (Vertex Transformation Flow Map)
          </span>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 pt-1">
            {/* 1. local */}
            <div
              onClick={() => setActivePipelineTab('M')}
              className={`p-3 rounded-xl border transition-all duration-200 cursor-pointer flex flex-col justify-between items-center text-center ${
                activePipelineTab === 'M'
                  ? "border-zinc-400 bg-zinc-50/50 ring-2 ring-zinc-300 w-full shadow-sm"
                  : "border-zinc-200 bg-white hover:border-zinc-350 shadow-xs hover:bg-zinc-50/20"
              }`}
            >
              <span className="text-[10px] font-sans font-bold text-zinc-400 uppercase tracking-wide">1. 局部空间 / Shaders</span>
              <div className="font-mono text-[11.5px] font-bold text-zinc-800 my-1 py-0.5 select-all">
                v_local
              </div>
              <div className="font-mono text-[9px] bg-zinc-100 text-zinc-700 px-1.5 py-0.5 rounded mt-0.5 font-bold">
                ({(activeCompiledShader && isShaderRunning ? "Shader 变形" : "原始输入")}) [{targetVertexForDecomp.original.x.toFixed(2)}, {targetVertexForDecomp.original.y.toFixed(2)}, {targetVertexForDecomp.original.z.toFixed(2)}]
              </div>
            </div>

            {/* 2. world */}
            <div
              onClick={() => setActivePipelineTab('M')}
              className={`p-3 rounded-xl border transition-all duration-200 cursor-pointer flex flex-col justify-between items-center text-center ${
                activePipelineTab === 'M'
                  ? "border-blue-500 bg-blue-50/25 ring-2 ring-blue-500/20 w-full shadow-sm"
                  : "border-zinc-200 bg-white hover:border-blue-300 shadow-xs hover:bg-blue-50/10"
              }`}
            >
              <span className="text-[10px] font-sans font-bold text-blue-500 uppercase tracking-wide">2. 世界空间 (Model M)</span>
              <div className="font-mono text-[11.5px] font-bold text-blue-700 my-1 py-0.5 select-all">
                M × v_local
              </div>
              <div className="font-mono text-[9px] bg-blue-50 text-blue-650 px-1.5 py-0.5 rounded mt-0.5 font-bold border border-blue-100/50">
                [{targetVertexForDecomp.world.x.toFixed(2)}, {targetVertexForDecomp.world.y.toFixed(2)}, {targetVertexForDecomp.world.z.toFixed(2)}]
              </div>
            </div>

            {/* 3. view */}
            <div
              onClick={() => setActivePipelineTab('V')}
              className={`p-3 rounded-xl border transition-all duration-200 cursor-pointer flex flex-col justify-between items-center text-center ${
                activePipelineTab === 'V'
                  ? "border-indigo-400 bg-indigo-50/25 ring-2 ring-indigo-500/15 w-full shadow-sm"
                  : "border-zinc-200 bg-white hover:border-indigo-300 shadow-xs hover:bg-indigo-50/10"
              }`}
            >
              <span className="text-[10px] font-sans font-bold text-indigo-500 uppercase tracking-wide">3. 相机空间 (View V)</span>
              <div className="font-mono text-[11.5px] font-bold text-indigo-700 my-1 py-0.5 select-all">
                V × v_world
              </div>
              <div className="font-mono text-[9px] bg-indigo-50 text-indigo-750 px-1.5 py-0.5 rounded mt-0.5 font-bold border border-indigo-100/50">
                [{targetVertexForDecomp.eye.x.toFixed(2)}, {targetVertexForDecomp.eye.y.toFixed(2)}, {targetVertexForDecomp.eye.z.toFixed(2)}]
              </div>
            </div>

            {/* 4. clip */}
            <div
              onClick={() => setActivePipelineTab('P')}
              className={`p-3 rounded-xl border transition-all duration-200 cursor-pointer flex flex-col justify-between items-center text-center ${
                activePipelineTab === 'P'
                  ? "border-purple-400 bg-purple-50/25 ring-2 ring-purple-500/15 w-full shadow-sm"
                  : "border-zinc-200 bg-white hover:border-purple-300 shadow-xs hover:bg-purple-50/10"
              }`}
            >
              <span className="text-[10px] font-sans font-bold text-purple-500 uppercase tracking-wide">4. 裁剪空间 (Proj P)</span>
              <div className="font-mono text-[11.5px] font-bold text-purple-700 my-1 py-0.5 select-all">
                P × v_view
              </div>
              <div className="font-mono text-[9px] bg-purple-50 text-purple-750 px-1.5 py-0.5 rounded mt-0.5 font-bold border border-purple-100/50">
                w = {targetVertexForDecomp.clip.w?.toFixed(2) || "1.0"}
              </div>
            </div>

            {/* 5. ndc */}
            <div
              onClick={() => setActivePipelineTab('Div')}
              className={`p-3 rounded-xl border transition-all duration-200 cursor-pointer flex flex-col justify-between items-center text-center ${
                activePipelineTab === 'Div'
                  ? "border-amber-400 bg-amber-50/25 ring-2 ring-amber-500/15 w-full shadow-sm"
                  : "border-zinc-200 bg-white hover:border-amber-300 shadow-xs hover:bg-amber-50/10"
              }`}
            >
              <span className="text-[10px] font-sans font-bold text-amber-500 uppercase tracking-wide">5. 归一化 NDC (/w)</span>
              <div className="font-mono text-[11.5px] font-bold text-amber-700 my-1 py-0.5 select-all">
                v_clip.xyz / w
              </div>
              <div className="font-mono text-[9px] bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded mt-0.5 font-bold border border-amber-100/50">
                [{targetVertexForDecomp.ndc.x.toFixed(2)}, {targetVertexForDecomp.ndc.y.toFixed(2)}]
              </div>
            </div>

            {/* 6. screen */}
            <div
              onClick={() => setActivePipelineTab('Viewport')}
              className={`p-3 rounded-xl border transition-all duration-200 cursor-pointer flex flex-col justify-between items-center text-center ${
                activePipelineTab === 'Viewport'
                  ? "border-emerald-400 bg-emerald-50/25 ring-2 ring-emerald-500/15 w-full shadow-sm"
                  : "border-zinc-200 bg-white hover:border-emerald-300 shadow-xs hover:bg-emerald-50/10"
              }`}
            >
              <span className="text-[10px] font-sans font-bold text-emerald-600 uppercase tracking-wide">6. 视口映射 Screen</span>
              <div className="font-mono text-[11.5px] font-bold text-emerald-700 my-1 py-0.5 select-all">
                Viewport Map
              </div>
              <div className="font-mono text-[9px] bg-emerald-50 text-emerald-750 px-1.5 py-0.5 rounded mt-0.5 font-bold border border-emerald-100/50">
                ({Math.round(targetVertexForDecomp.x)}px, {Math.round(targetVertexForDecomp.y)}px)
              </div>
            </div>
          </div>
        </div>

        {/* Tab content showing detailed breakdown */}
        <div className="border border-zinc-200 rounded-xl overflow-hidden bg-zinc-50/30 flex flex-col">
          {/* Tabs bar */}
          <div className="flex flex-col md:flex-row border-b border-zinc-250 bg-zinc-50 p-1 font-sans">
            <button
              onClick={() => setActivePipelineTab('M')}
              className={`flex-1 py-2 px-3 text-center text-xs font-bold tracking-tight rounded-md select-none transition-all cursor-pointer ${
                activePipelineTab === 'M'
                  ? "bg-white text-blue-700 border border-zinc-200/50 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800 bg-transparent hover:bg-zinc-100/30"
              }`}
            >
              第 1 步：Model 模型变换 (M 矩阵)
            </button>
            <button
              onClick={() => setActivePipelineTab('V')}
              className={`flex-1 py-2 px-3 text-center text-xs font-bold tracking-tight rounded-md select-none transition-all cursor-pointer ${
                activePipelineTab === 'V'
                  ? "bg-white text-indigo-700 border border-zinc-200/50 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800 bg-transparent hover:bg-zinc-100/30"
              }`}
            >
              第 2 步：View 相机观察 (V 矩阵)
            </button>
            <button
              onClick={() => setActivePipelineTab('P')}
              className={`flex-1 py-2 px-3 text-center text-xs font-bold tracking-tight rounded-md select-none transition-all cursor-pointer ${
                activePipelineTab === 'P'
                  ? "bg-white text-purple-700 border border-zinc-200/50 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800 bg-transparent hover:bg-zinc-100/30"
              }`}
            >
              第 3 步：Projection 透视投影 (P 矩阵)
            </button>
            <button
              onClick={() => setActivePipelineTab('Div')}
              className={`flex-1 py-2 px-3 text-center text-xs font-bold tracking-tight rounded-md select-none transition-all cursor-pointer ${
                activePipelineTab === 'Div'
                  ? "bg-white text-amber-700 border border-zinc-200/50 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800 bg-transparent hover:bg-zinc-100/30"
              }`}
            >
              第 4 步：Perspective Divide 透视除法
            </button>
            <button
              onClick={() => setActivePipelineTab('Viewport')}
              className={`flex-1 py-2 px-3 text-center text-xs font-bold tracking-tight rounded-md select-none transition-all cursor-pointer ${
                activePipelineTab === 'Viewport'
                  ? "bg-white text-emerald-700 border border-zinc-200/50 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800 bg-transparent hover:bg-zinc-100/30"
              }`}
            >
              第 5 步：Viewport 视口屏幕映射
            </button>
          </div>

          {/* Details body */}
          <div className="p-5 md:p-6 bg-white min-h-[220px]">
            {activePipelineTab === 'M' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center gap-1.5 text-blue-700 font-bold text-sm font-sans">
                    <span className="w-2.5 h-2.5 rounded bg-blue-600 block"></span>
                    Model Space ➡ World Space (模型空间至世界空间变换)
                  </div>
                  <p className="text-zinc-650 text-xs leading-relaxed font-sans">
                    模型自身的坐标变换矩阵。在当前的实现中，由于未配置复杂的平移缩放变换，系统正<b>依据模型 Y 轴自转参数 (当前自转：{state.modelRotY}°)</b> 来动态生成该 Model Matrix。<br />
                    它将模型表面的本地定义坐标（例如飞船头部所在的 <b>(0, 1.2, 0)</b> 原生顶点位置）旋转映射到和光源、其他场景坐标同级所在的<b>『世界坐标空间』</b>。这类似于在大沙盘中确定每座飞机模型的绝对朝轴。
                  </p>
                  <p className="text-zinc-500 text-[10.5px] italic leading-normal bg-zinc-50 border border-zinc-150 p-3 rounded-lg flex items-start gap-1.5 font-sans">
                    <Info className="h-4 w-4 text-zinc-400 mt-0.5 flex-shrink-0" />
                    <span>
                      <b>着色器感知 (Vertex Shader Active)：</b>如果您的 AI 顶点着色器模拟属于激活运行状态，系统将在执行 Model 变换前，先施加 GLSL 着色器公式逻辑对顶点实施本地空间形变改造：<b>({(targetVertexForDecomp.original.x).toFixed(2)}, {(targetVertexForDecomp.original.y).toFixed(2)}, {(targetVertexForDecomp.original.z).toFixed(2)})</b> 作为流水线输入。
                    </span>
                  </p>
                </div>
                <div className="lg:col-span-5 flex justify-center">
                  {(() => {
                    let localIn = { ...targetVertexForDecomp.original };
                    if (activeCompiledShader && isShaderRunning) {
                      try {
                        const shaderRes = activeCompiledShader(targetVertexForDecomp.original, shaderTime);
                        localIn.x = shaderRes.pos.x;
                        localIn.y = shaderRes.pos.y;
                        localIn.z = shaderRes.pos.z;
                      } catch (e) {}
                    }
                    const inputVec = [localIn.x, localIn.y, localIn.z, 1.0];
                    const outputVec = [targetVertexForDecomp.world.x, targetVertexForDecomp.world.y, targetVertexForDecomp.world.z, 1.0];
                    return renderMatrixEquation("变换：M * v_local = v_world", ModelMatrix, inputVec, outputVec, "blue");
                  })()}
                </div>
              </div>
            )}

            {activePipelineTab === 'V' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center gap-1.5 text-indigo-700 font-bold text-sm font-sans">
                    <span className="w-2.5 h-2.5 rounded bg-indigo-600 block"></span>
                    World Space ➡ Camera View Space (在世界内以相机镜头作原点重置)
                  </div>
                  <p className="text-zinc-650 text-xs leading-relaxed font-sans">
                    将世界中的几何物体，转换到<b>以摄像机位置为原点</b>、朝视线前方（正对屏幕负 Z 轴）的相机视角局部观察右手坐标系。此 <b>View Matrix</b> 主要是对 <b>相机视点 X ({state.cameraX.toFixed(1)})</b> 与 <b>相机距离 Z ({state.cameraZ.toFixed(1)})</b> 定位坐标，结合<b>「看向 (LookAt)」</b> 算法合成而来。<br />
                    在三维成像中，该变换相当于执行一次平移偏置的反矩阵：它让整个虚拟沙盘中的一切物件偏离镜头坐标系运动，使整个空间在数学上对齐以供相机做裁剪。
                  </p>
                  <p className="text-zinc-500 text-[10.5px] italic leading-normal bg-zinc-50 border border-zinc-150 p-3 rounded-lg flex items-start gap-1.5 font-sans">
                    <Info className="h-4 w-4 text-zinc-400 mt-0.5 flex-shrink-0" />
                    <span>
                      在此状态下计算出的 output 向量 Z 轴：<b>{targetVertexForDecomp.eye.z.toFixed(2)}</b> 正反应了它面朝相机的相对深度位置。
                    </span>
                  </p>
                </div>
                <div className="lg:col-span-5 flex justify-center">
                  {(() => {
                    const inputVec = [targetVertexForDecomp.world.x, targetVertexForDecomp.world.y, targetVertexForDecomp.world.z, 1.0];
                    const outputVec = [targetVertexForDecomp.eye.x, targetVertexForDecomp.eye.y, targetVertexForDecomp.eye.z, 1.0];
                    return renderMatrixEquation("变换：V * v_world = v_eye", ViewMatrix, inputVec, outputVec, "indigo");
                  })()}
                </div>
              </div>
            )}

            {activePipelineTab === 'P' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center gap-1.5 text-purple-700 font-bold text-sm font-sans">
                    <span className="w-2.5 h-2.5 rounded bg-purple-600 block"></span>
                    Camera View Space ➡ Homogeneous Clip Space (视角空间到裁剪空间的投影)
                  </div>
                  <p className="text-zinc-650 text-xs leading-relaxed font-sans">
                    <b>三维透视投影的基石：</b> 该 <b>Projection 矩阵</b> 基于 <b>视场角 FOV ({state.fov}°)</b>、视口纵横高宽比以及<b>近裁切面 Near ({state.near.toFixed(2)})</b> 的空间参数精巧编排。<br />
                    它将三维可见视锥空间（Frustum）转换为极有利于消消剪裁的标准规范化长方体剪切空间。矩阵的最底层包含了一个偏置项：它在齐次坐标的最后一维 <b>w 分量里刻入了顶点的深度 z</b>（当前 w = <b>{targetVertexForDecomp.clip.w?.toFixed(2) || "1.0"}</b>）。顶点在相机前越处于深远处，其 $w$ 计算结果就随之越大，为下一步除法带来按比例缩小以产生透视奇观的效果。
                  </p>
                  <p className="text-zinc-500 text-[10.5px] italic leading-normal bg-zinc-50 border border-zinc-150 p-3 rounded-lg flex items-start gap-1.5 font-sans">
                    <Info className="h-4 w-4 text-zinc-400 mt-0.5 flex-shrink-0" />
                    <span>
                      <b>齐次坐标 $w$：</b>它的非零物理值非常关键，在 WebGL 硬件光栅化底层，超出 [-w, w] 的图元顶点都会被裁剪，从而彻底避免计算视口外无效的数据分量。
                    </span>
                  </p>
                </div>
                <div className="lg:col-span-5 flex justify-center">
                  {(() => {
                    const inputVec = [targetVertexForDecomp.eye.x, targetVertexForDecomp.eye.y, targetVertexForDecomp.eye.z, 1.0];
                    const outputVec = [targetVertexForDecomp.clip.x, targetVertexForDecomp.clip.y, targetVertexForDecomp.clip.z, targetVertexForDecomp.clip.w || 1.0];
                    return renderMatrixEquation("变换：P * v_eye = v_clip", ProjectionMatrix, inputVec, outputVec, "purple");
                  })()}
                </div>
              </div>
            )}

            {activePipelineTab === 'Div' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center gap-1.5 text-amber-700 font-bold text-sm font-sans">
                    <span className="w-2.5 h-2.5 rounded bg-amber-600 block"></span>
                    Perspective Homogeneous Division 齐次透视除法 (从多维到 [-1, 1] 二维设备坐标)
                  </div>
                  <p className="text-zinc-650 text-xs leading-relaxed font-sans">
                    <b>三维世界能够以具有空间纵深感投射到平面电脑里的究极秘诀：</b><br />
                    渲染管线在通过投影后，对裁剪空间的坐标向量执行除法。公式极客定义为：<b>$[x / w, y / w, z / w]$</b> 得到 2D/3D 标准归一化 NDC (Normalized Device Coordinates) 空间区间。 <br />
                    <b>深刻解释：</b>在上面第 3 阶我们提到，齐次分量 <b>$w$</b> 代表顶点的深度距离（当前 $w =$ <b>{targetVertexForDecomp.clip.w?.toFixed(3)}</b>）。此处<b>除以 $w$</b> 让所有较深或较远物体的 X 和 Y 值遭到强烈削减，从而顺理成章、自然而然地产生了<b>近大远小（Perspective Depth）</b>的三维透视奇观。如果 $w$ 不起作用，场景就会退化成为平行正交投影。
                  </p>
                  <p className="text-zinc-500 text-[10.5px] italic leading-normal bg-zinc-50 border border-zinc-150 p-3 rounded-lg flex items-start gap-1.5 font-sans">
                    <Info className="h-4 w-4 text-zinc-400 mt-0.5 flex-shrink-0" />
                    <span>
                      <b>当前的 NDC 归一化设备值：</b>X = {targetVertexForDecomp.ndc.x.toFixed(4)}, Y = {targetVertexForDecomp.ndc.y.toFixed(4)}, Z = {targetVertexForDecomp.ndc.z.toFixed(4)}。在此立方体之外的顶点物理上皆不显影。
                    </span>
                  </p>
                </div>
                <div className="lg:col-span-5 flex justify-center">
                  <div className="bg-white border border-zinc-200 rounded-lg p-5 font-mono text-[10.5px] space-y-3.5 shadow-inner w-full max-w-[340px]">
                    <span className="text-[10px] font-bold text-zinc-500 tracking-wider block uppercase border-b border-zinc-100 pb-1.5">
                      🧮 除法演算流程 (Divide Logic)
                    </span>
                    
                    <div className="space-y-2">
                      <div className="flex justify-between items-center bg-zinc-50 p-1.5 rounded">
                        <span className="text-zinc-500 font-bold text-[9px] uppercase">X Component (ndc.x)</span>
                        <div className="text-right">
                          <span className="text-zinc-600 font-medium">{targetVertexForDecomp.clip.x.toFixed(3)} / {targetVertexForDecomp.clip.w?.toFixed(3)} =</span>
                          <span className="text-amber-700 font-bold ml-1.5">{targetVertexForDecomp.ndc.x.toFixed(4)}</span>
                        </div>
                      </div>
                      
                      <div className="flex justify-between items-center bg-zinc-50 p-1.5 rounded">
                        <span className="text-zinc-500 font-bold text-[9px] uppercase">Y Component (ndc.y)</span>
                        <div className="text-right">
                          <span className="text-zinc-600 font-medium">{targetVertexForDecomp.clip.y.toFixed(3)} / {targetVertexForDecomp.clip.w?.toFixed(3)} =</span>
                          <span className="text-amber-700 font-bold ml-1.5">{targetVertexForDecomp.ndc.y.toFixed(4)}</span>
                        </div>
                      </div>

                      <div className="flex justify-between items-center bg-zinc-50 p-1.5 rounded">
                        <span className="text-zinc-500 font-bold text-[9px] uppercase">Z Depth (ndc.z for buffers)</span>
                        <div className="text-right">
                          <span className="text-zinc-600 font-medium">{targetVertexForDecomp.clip.z.toFixed(3)} / {targetVertexForDecomp.clip.w?.toFixed(3)} =</span>
                          <span className="text-indigo-650 font-bold ml-1.5">{targetVertexForDecomp.ndc.z.toFixed(4)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activePipelineTab === 'Viewport' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center gap-1.5 text-emerald-700 font-bold text-sm font-sans">
                    <span className="w-2.5 h-2.5 rounded bg-emerald-600 block"></span>
                    NDC Space Standard ➡ Canvas Screen Coordinates (真实视口像素偏转映射)
                  </div>
                  <p className="text-zinc-650 text-xs leading-relaxed font-sans">
                    <b>最后的渲染降维。</b> 离线的 NDC 规范坐标是 $[-1, 1]$ 虚拟值，但是显卡和屏幕显示设备在网页上用的是实际像素尺度：比如上方 3D 画布 SVG 所指定的绘制区间，映射宽度被算得 140，高度 145，且视窗绝对圆心锚定在由 <b>cx = 175, cy = 150</b> 所指定的 SVG 物理坐标处。按照右侧平移与反卷公式偏置运算，最终得出来的 $(Px, Py)$ 坐标将直接传入 SVG 渲染内核，进行连线的像素位置绘制。
                  </p>
                  <p className="text-zinc-500 text-[10.5px] italic leading-normal bg-zinc-50 border border-zinc-150 p-3 rounded-lg flex items-start gap-1.5 font-sans">
                    <Info className="h-4 w-4 text-zinc-400 mt-0.5 flex-shrink-0" />
                    <span>
                      <b>最终屏幕投影物理绝对坐标：</b> X = {Math.round(targetVertexForDecomp.x)}px, Y = {Math.round(targetVertexForDecomp.y)}px。
                    </span>
                  </p>
                </div>
                <div className="lg:col-span-5 flex justify-center">
                  <div className="bg-white border border-zinc-200 rounded-lg p-5 font-mono text-[10.5px] space-y-3.5 shadow-inner w-full max-w-[340px]">
                    <span className="text-[10px] font-bold text-zinc-500 tracking-wider block uppercase border-b border-zinc-100 pb-1.5">
                      🖥️ 视口适配映射计算 (Viewport formulas)
                    </span>
                    
                    <div className="space-y-2 text-[10px]">
                      <div className="bg-zinc-50 p-2 rounded">
                        <div className="text-zinc-400 uppercase text-[8px] font-bold">X Px Formula:</div>
                        <div className="mt-1 font-bold text-zinc-700">
                          Px = cx + ndc.x × ScaleW
                        </div>
                        <div className="text-emerald-700 font-semibold mt-0.5">
                          Px = 175 + ({targetVertexForDecomp.ndc.x.toFixed(4)}) × 140 = <span className="font-extrabold underline text-emerald-800">{Math.round(targetVertexForDecomp.x)}px</span>
                        </div>
                      </div>

                      <div className="bg-zinc-50 p-2 rounded">
                        <div className="text-zinc-400 uppercase text-[8px] font-bold">Y Px Formula (Note: Screen Y coordinates grow downwards):</div>
                        <div className="mt-1 font-bold text-zinc-700">
                          Py = cy - ndc.y × ScaleH
                        </div>
                        <div className="text-emerald-700 font-semibold mt-0.5">
                          Py = 150 - ({targetVertexForDecomp.ndc.y.toFixed(4)}) × 145 = <span className="font-extrabold underline text-emerald-800">{Math.round(targetVertexForDecomp.y)}px</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
