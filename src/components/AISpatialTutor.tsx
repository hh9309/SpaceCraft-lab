import React, { useState, useRef, useEffect } from 'react';
import { HelpCircle, Send, Sparkles, AlertCircle, RefreshCw, Settings } from 'lucide-react';
import { ChatMessage, WorkspaceState } from '../types';

interface AISpatialTutorProps {
  workspaceState: WorkspaceState;
  promptTrigger?: string | null;
  onPromptProcessed?: () => void;
}

export default function AISpatialTutor({ workspaceState, promptTrigger, onPromptProcessed }: AISpatialTutorProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [showSettings, setShowSettings] = useState(false);
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('spacecraft_api_key') || '');
  const [apiModel, setApiModel] = useState(() => localStorage.getItem('spacecraft_api_model') || 'gemini');
  const [apiBaseUrl, setApiBaseUrl] = useState(() => localStorage.getItem('spacecraft_api_base_url') || '');

  // Initialize initial assistant message with hook to avoid duplicate initial lists
  useEffect(() => {
    if (messages.length === 0) {
      setMessages([
        {
          id: "init-1",
          role: 'assistant',
          content: "👋 您好！我是 SpaceCraft 3D 智慧空间计算助教。已经连接到您的实时 3D 实验环境。\n\n当前您正在浏览 **" + 
                   getTabNameZH(workspaceState.activeTab) + "**。您可以向我提问关于 3D 旋转、齐次坐标、绘制流水线 MVP 及骨骼蒙皮等图形学数学问题，还可以让我根据当前的参数状态帮您进行诊断！",
          timestamp: new Date().toLocaleTimeString()
        }
      ]);
    }
  }, [workspaceState.activeTab]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    if (promptTrigger) {
      handleSendMessage(promptTrigger);
      if (onPromptProcessed) {
        onPromptProcessed();
      }
    }
  }, [promptTrigger]);

  function getTabNameZH(tab: string) {
    if (tab === 'rotation') return 'Rotation Universe（旋转宇宙模块）';
    if (tab === 'homogeneous') return 'Homogeneous Space（齐次空间实验室）';
    if (tab === 'pipeline') return 'OpenGL Matrix Pipeline（图形流水线引擎）';
    if (tab === 'skeleton') return 'Skeleton Animation Studio（骨骼动画工作室）';
    return tab;
  }

  // Generate automated diagnostic questions based on current state
  function getDiagnosticChecks() {
    const diagnostics = [];
    if (workspaceState.activeTab === 'rotation') {
      if (Math.abs(Math.abs(workspaceState.eulerY) - 90) < 5) {
        diagnostics.push({
          title: "⚠️ 可能触发的 Gimbal Lock (万向锁)",
          desc: "当 y 轴旋转接近 ±90° 时，会导致第一轴(X)和第三轴(Z)的旋转轴线重合，从而丢失一个维度的旋转自由度重合现象。让 AI 分析如何解决？"
        });
      }
    } else if (workspaceState.activeTab === 'homogeneous') {
      if (workspaceState.tw === 0) {
        diagnostics.push({
          title: "⚠️ w = 0 奇异状态说明",
          desc: "齐次坐标中的 w 分量为 0，代表此点是无穷远处的方向向量，而非具体位置。点击让 AI 深度解释其本质。"
        });
      }
    } else if (workspaceState.activeTab === 'pipeline') {
      if (workspaceState.near >= workspaceState.far) {
        diagnostics.push({
          title: "⚠️ 裁剪窗口设置不当",
          desc: "近裁剪面(Near)大于或等于远裁剪面(Far)，会导致几何体被错误丢弃。点击查看正确的图形管线解决方案。"
        });
      }
    }
    return diagnostics;
  }

  async function handleSendMessage(textToSend: string) {
    if (!textToSend.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: textToSend,
      timestamp: new Date().toLocaleTimeString()
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    const savedKey = localStorage.getItem('spacecraft_api_key') || '';
    const savedModel = localStorage.getItem('spacecraft_api_model') || 'gemini';
    const savedBaseUrl = localStorage.getItem('spacecraft_api_base_url') || '';

    // If API Key is present in localStorage, use client-side direct request (GitHub Pages / pure static site friendly!)
    if (savedKey.trim()) {
      try {
        const baseSystemIns = `You are the AI Spatial Computing Tutor in "SpaceCraft 3D".
You help users understand 3D graphic pipelines, linear algebra, rotation matrices, quaternions, gimbal locks, homogeneous coordinates, rendering pipelines, MVP matrices, skeletal animation, and graphics shader development.

Guidelines:
1. Be highly scientific, educational, visually instructive, and clear. Avoid robotic templates.
2. Ground your comments in the USER'S CURRENT ACTIONS AND STATE when relevant. The state provided outlines the active module they are inspecting and their current math variables (Euler angles, Camera FOV, skeletal bones, translation vector).
3. Discuss the physics, math, and concepts literally:
   - For Gimbal Lock: Explain loss of degrees of freedom under specific coordinate rotation alignment (e.g., Pitch approaching 90 degrees in YXZ convention).
   - For w-component: explain how it scales translation vectors and enables projective coordinate mathematics.
   - For Matrix Order: emphasize why we multiply MVP from right to left (M -> V -> P) but describe the space transformation flows.
4. If asked to generate shader code or matrix transformation code, provide premium, beautifully commented, and valid code snippets (OpenGL/GLSL or JS/TS) in standard markdown blocks.
5. Answer in the same language as the user's message (e.g., Chinese or English).
Currently, the user is in the: ${workspaceState ? workspaceState.activeTab : 'Rotation Universe'} module.
Current State: ${JSON.stringify(workspaceState || {})}`;

        let text = "";

        if (savedModel === 'gemini') {
          const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${savedKey}`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              contents: [...messages, userMsg].map(({ role, content }) => ({
                role: role === 'user' ? 'user' : 'model',
                parts: [{ text: content }]
              })),
              systemInstruction: {
                parts: [{ text: baseSystemIns }]
              },
              generationConfig: {
                temperature: 0.7,
              }
            })
          });

          if (!response.ok) {
            const errBody = await response.text();
            throw new Error(`Gemini API 响应错误 (${response.status}): ${errBody || '请确认您的 Key 是否有效'}`);
          }

          const resData = await response.json();
          text = resData.candidates?.[0]?.content?.parts?.[0]?.text || "";
          if (!text) {
            throw new Error("Gemini 未返回任何有效文字，可能是受到了安全策略的拦截。");
          }

        } else {
          // deepseek endpoint setup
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
            baseUrl = savedBaseUrl.trim();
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
                { role: "system", content: baseSystemIns },
                ...([...messages, userMsg].map(({ role, content }) => ({
                  role: role === 'user' ? 'user' : 'assistant',
                  content: content
                })))
              ],
              temperature: 0.7
            })
          });

          if (!response.ok) {
            const errBody = await response.text();
            throw new Error(`DeepSeek API 响应错误 (${response.status}): ${errBody || '请确认您的 Key 与 Base URL 是否正确'}`);
          }

          const resData = await response.json();
          const reasoningText = resData.choices?.[0]?.message?.reasoning_content || "";
          const mainText = resData.choices?.[0]?.message?.content || "";

          if (reasoningText) {
            text += `> 💡 **DeepSeek V4 Pro 深度思考过程**:\n> ${reasoningText.split('\n').join('\n> ')}\n\n`;
          }
          text += mainText;

          if (!text) {
            throw new Error("DeepSeek 未返回任何有效回复，请确认当前模型是 deepseek-v4-pro 且模型账户余额充足。");
          }
        }

        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: text,
          timestamp: new Date().toLocaleTimeString()
        }]);

      } catch (err: any) {
        console.error("Direct browser API call failed:", err);
        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `❌ [端侧大模型 API 请求失败]: ${err.message || '网络连接失败，请确认 API Key，或者浏览器存在跨域限制(CORS)'}`,
          timestamp: new Date().toLocaleTimeString()
        }]);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // Otherwise, fallback to local/development server-side endpoint /api/chat
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [...messages, userMsg].map(({ role, content }) => ({ role, content })),
          workspaceState
        })
      });

      const data = await response.json();
      if (response.ok && data.text) {
        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: data.text,
          timestamp: new Date().toLocaleTimeString()
        }]);
      } else {
        if (response.status === 404 || response.status === 502) {
          throw new Error("检测到服务端接口不可用。当前系统可能托管在 GitHub Pages 等静态浏览器端环境，请您点击在最右上角的 ⚙️ 齿轮按钮，配置您自己的 API Key 后直接发起调用！");
        }
        throw new Error(data.error || "获取回复失败");
      }
    } catch (err: any) {
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `❌ [连接服务失败]: ${err.message || '网络连接失败，请重试！如果您是在 GitHub 浏览器直接访问，请点击右上角的 ⚙️ 图标配置您的 API Key。'}`,
        timestamp: new Date().toLocaleTimeString()
      }]);
    } finally {
      setIsLoading(false);
    }
  }

  const suggestions = [
    { label: "万向节锁原理解析 🗝️", text: "请为我深度推导和分析 Gimbal Lock（万向节锁）是如何发生的？为什么四元数能完美解决它？" },
    { label: "齐次坐标 w 分量的真实意义 📐", text: "为什么 3D 平移矩阵没办法用 3x3 矩阵表达，必须扩展到 4D 齐次空间？w 到底扮演了什么角色？" },
    { label: "MVP 矩阵链左乘与右乘 🔄", text: "模型矩阵 M、观察矩阵 V、投影矩阵 P 相乘的经典顺序为什么是 P * V * M？如果写反了会发生什么现象？" },
    { label: "自动生成顶点片元 Shader 💎", text: "请按我当前的 pipeline 参数自动为我编写一段能够运行 4x4 MVP 空间变换的顶点 Shader 代码（GLSL）并附带注释。" },
    { label: "FK 与 IK 的核心差别 🐒", text: "我们动画模块的层级树是通过正向动力学(FK)驱动的。如果换成逆向动力学(IK)控制，骨骼的变换算式应该怎么推导？" },
  ];

  // Simple Markdown-to-HTML parser to display Code Blocks elegantly
  function renderContent(content: string) {
    const parts = content.split(/```/);
    return parts.map((part, index) => {
      if (index % 2 === 1) {
        // This is a code block (keep precise dark monospace block for readability of script outputs)
        const lines = part.trim().split('\n');
        const language = lines[0].match(/^[a-zA-Z0-9+#_]+/)?.[0] || 'code';
        const code = lines.slice(language === 'code' ? 0 : 1).join('\n');
        return (
          <div key={index} className="my-3 overflow-hidden rounded-lg border border-zinc-200 bg-[#0F0F11] font-mono text-xs shadow-xs w-full">
            <div className="flex items-center justify-between border-b border-zinc-850 bg-[#161619] px-3 py-1.5 text-zinc-400">
              <span className="text-[10px] uppercase tracking-wider text-blue-400 font-semibold">{language}</span>
              <button 
                onClick={() => navigator.clipboard.writeText(code)}
                className="text-[10px] hover:text-white transition-colors cursor-pointer"
              >
                复制
              </button>
            </div>
            <pre className="overflow-x-auto p-3 text-zinc-200 whitespace-pre scrollbar-none">
              <code>{code}</code>
            </pre>
          </div>
        );
      } else {
        // Plain text with safety transformations for bold and lines
        const lines = part.split('\n');
        return lines.map((line, lIdx) => {
          let renderedLine = line;
          // Bold matches
          const boldRegex = /\*\*(.*?)\*\*/g;
          const boldParts = [];
          let lastIdx = 0;
          let match;
          while ((match = boldRegex.exec(line)) !== null) {
            boldParts.push(line.substring(lastIdx, match.index));
            boldParts.push(<strong key={match.index} className="text-blue-600 font-semibold">{match[1]}</strong>);
            lastIdx = boldRegex.lastIndex;
          }
          boldParts.push(line.substring(lastIdx));

          return (
            <div key={lIdx} className="mb-2 leading-relaxed text-sm text-zinc-800">
              {boldParts.length > 1 ? boldParts : renderedLine}
            </div>
          );
        });
      }
    });
  }

  return (
    <div id="ai_spatial_tutor" className="flex flex-col h-full bg-white border-l border-zinc-200 overflow-hidden relative">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-zinc-50 border-b border-zinc-200">
        <div className="flex items-center gap-2">
          <div className="p-1 px-1.5 rounded bg-blue-50 border border-blue-200 text-blue-600">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-semibold text-xs text-zinc-900 tracking-wide">AI 空间计算学术导师</h3>
            <p className="text-[10px] text-emerald-600 flex items-center gap-1 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              {localStorage.getItem('spacecraft_api_key') 
                ? `端侧 AI: ${localStorage.getItem('spacecraft_api_model') === 'gemini' ? 'Gemini 2.5' : 'DeepSeek V4 Pro'}` 
                : '在线模型就绪 · 实时参数关联'}
            </p>
          </div>
        </div>
        <button
          onClick={() => setShowSettings(!showSettings)}
          className={`p-1.5 rounded border text-zinc-500 hover:text-zinc-800 hover:bg-zinc-100 transition-all cursor-pointer ${
            showSettings ? 'bg-zinc-100 border-zinc-350 text-zinc-900' : 'border-zinc-200'
          }`}
          title="配置大模型 API Key"
        >
          <Settings className={`h-3.5 w-3.5 ${showSettings ? 'rotate-45' : ''} transition-transform duration-300`} />
        </button>
      </div>

      {/* Real-time Settings Panel */}
      {showSettings && (
        <div className="mx-3 mt-3 p-3 bg-zinc-50/95 border border-zinc-200 shadow-sm rounded-lg space-y-3.5 text-xs text-zinc-600 font-sans animate-in fade-in slide-in-from-top-1 duration-200 z-20 relative">
          <div className="font-semibold text-zinc-850 text-xs border-b border-zinc-200 pb-1.5 flex items-center gap-1.5">
            <Settings className="h-3.5 w-3.5 text-blue-600 animate-spin-slow" />
            <span>⚙️ 端侧独立大模型配置</span>
          </div>
          
          <div className="text-[10px] text-zinc-500 leading-normal bg-white p-2 rounded border border-zinc-150 shadow-xxs">
            💡 <strong>静态部署友好支持：</strong>项目部署到 GitHub Pages 等静态浏览器端后，您可以直接在这里配置您个人的 API Key 并在端侧建立直连，安全可靠。
          </div>

          <div className="space-y-1">
            <label className="block text-[10.5px] font-bold text-zinc-700">1. 手工输入 API-Key:</label>
            <input
              type="password"
              placeholder="请输入有效的 API Key"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="w-full bg-white border border-zinc-250 rounded px-2.5 py-1.5 text-xs text-zinc-850 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono shadow-inner"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[10.5px] font-bold text-zinc-700">2. 选择大模型 (Choose Model):</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setApiModel('gemini')}
                className={`py-1.5 px-2 rounded-md border text-center transition-all cursor-pointer font-medium text-[10.5px] flex flex-col items-center justify-center gap-0.5 ${
                  apiModel === 'gemini'
                    ? 'border-blue-500 bg-blue-50/40 text-blue-700 shadow-xs ring-1 ring-blue-450'
                    : 'border-zinc-200 bg-white hover:bg-zinc-100/60 text-zinc-650'
                }`}
              >
                <span className="font-bold">Gemini 2.5 Flash</span>
                <span className="text-[8.5px] text-zinc-400">谷歌极速多模态</span>
              </button>
              <button
                type="button"
                onClick={() => setApiModel('deepseek')}
                className={`py-1.5 px-2 rounded-md border text-center transition-all cursor-pointer font-medium text-[10.5px] flex flex-col items-center justify-center gap-0.5 ${
                  apiModel === 'deepseek'
                    ? 'border-emerald-500 bg-emerald-50/40 text-emerald-700 shadow-xs ring-1 ring-emerald-450'
                    : 'border-zinc-200 bg-white hover:bg-zinc-100/60 text-zinc-650'
                }`}
              >
                <span className="font-bold">DeepSeek V4 Pro</span>
                <span className="text-[8.5px] text-zinc-400">旗舰多模态推理</span>
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between items-center">
              <label className="block text-[10.5px] font-bold text-zinc-700">3. 接口 Base URL (可选/代理专供):</label>
            </div>
            <input
              type="text"
              placeholder="默认官方: https://api.deepseek.com"
              value={apiBaseUrl}
              onChange={(e) => setApiBaseUrl(e.target.value)}
              className="w-full bg-white border border-zinc-250 rounded px-2.5 py-1.5 text-[11px] text-zinc-850 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono shadow-inner"
            />
            <p className="text-[8.5px] text-zinc-400 leading-normal">
              注：可填入 SiliconFlow、OpenRouter 或者是国内自建 CORS 反向代理地址，完美规避浏览器跨域限制。
            </p>
          </div>

          <div className="flex gap-2 pt-1 border-t border-zinc-200">
            <button
              onClick={() => {
                localStorage.setItem('spacecraft_api_key', apiKey.trim());
                localStorage.setItem('spacecraft_api_model', apiModel);
                localStorage.setItem('spacecraft_api_base_url', apiBaseUrl.trim());
                setShowSettings(false);
              }}
              className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold rounded shadow-sm cursor-pointer transition-all active:scale-95 text-center flex items-center justify-center"
            >
              ✓ 确认大模型选择
            </button>
            {(apiKey || apiBaseUrl) && (
              <button
                onClick={() => {
                  localStorage.removeItem('spacecraft_api_key');
                  localStorage.removeItem('spacecraft_api_model');
                  localStorage.removeItem('spacecraft_api_base_url');
                  setApiKey('');
                  setApiModel('gemini');
                  setApiBaseUrl('');
                  setShowSettings(false);
                }}
                className="py-1.5 px-2.5 bg-zinc-200 hover:bg-zinc-300 text-zinc-700 text-[11px] font-semibold rounded cursor-pointer transition-all text-center flex items-center justify-center"
              >
                重置
              </button>
            )}
          </div>
        </div>
      )}

      {/* Real-time Lab State Diagnostic Panel */}
      {getDiagnosticChecks().length > 0 && (
        <div className="mx-3 mt-3 p-3 bg-amber-50/60 border border-amber-200/80 rounded flex flex-col gap-2 shadow-xs">
          {getDiagnosticChecks().map((dialog, index) => (
            <div key={index} className="flex gap-2 items-start text-xs text-amber-900">
              <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong className="block text-amber-950 font-semibold">{dialog.title}</strong>
                <span className="text-amber-800 font-sans text-[11px] block mt-0.5">{dialog.desc}</span>
                <button 
                  onClick={() => handleSendMessage(`关于我现在的操作状态：我认为我触发了“${dialog.title}”。你能帮我诊断并解释到底发生了什么吗？`)}
                  className="mt-1.5 px-2.5 py-1 bg-white hover:bg-amber-100/50 border border-amber-300 text-[10px] text-amber-800 rounded tracking-wide transition-all cursor-pointer font-sans shadow-xs font-semibold"
                >
                  诊断当前的操作偏差
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-zinc-50/20">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col max-w-[85%] ${
              msg.role === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'
            }`}
          >
            <div className="text-[10px] text-zinc-400 mb-1 font-sans font-medium">
              {msg.role === 'user' ? '您' : 'AI 空间导师'} • {msg.timestamp}
            </div>
            <div
              className={`p-3 text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-blue-600 text-white rounded-tl-xl rounded-bl-xl rounded-br-xl shadow-xs'
                  : 'bg-white text-zinc-850 border border-zinc-200 rounded-tr-xl rounded-bl-xl rounded-br-xl shadow-xs'
              }`}
            >
              {renderContent(msg.content)}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex flex-col items-start max-w-[85%]">
            <div className="text-[10px] text-zinc-400 mb-1 font-sans font-medium">导师演算中...</div>
            <div className="p-3 bg-white border border-zinc-200 text-zinc-500 rounded-tr-xl rounded-bl-xl rounded-br-xl flex items-center gap-3 shadow-xs">
              <RefreshCw className="h-4 w-4 animate-spin text-blue-600" />
              <span className="text-xs">推导演算及提取空间矩阵中...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggestion Tokens */}
      <div className="px-3 py-2 bg-zinc-50 border-t border-zinc-200 flex overflow-x-auto gap-2 scrollbar-none whitespace-nowrap">
        {suggestions.map((sug, index) => (
          <button
            key={index}
            onClick={() => handleSendMessage(sug.text)}
            className="px-2.5 py-1 bg-white hover:bg-zinc-100 border border-zinc-200 text-[10px] text-zinc-600 hover:text-zinc-900 rounded transition-all list-none cursor-pointer font-medium shadow-xs"
          >
            {sug.label}
          </button>
        ))}
      </div>

      {/* Send Input */}
      <div className="p-4 bg-white border-t border-zinc-200 flex gap-2">
        <div className="relative flex-1">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage(input)}
            placeholder="输入三维计算、矩阵或动力学概念提问..."
            className="w-full bg-zinc-50 border border-zinc-200 rounded-md px-3 py-2 text-xs text-zinc-800 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-all shadow-xs"
          />
        </div>
        <button
          onClick={() => handleSendMessage(input)}
          disabled={!input.trim() || isLoading}
          className="p-2 px-3.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-md transition-colors cursor-pointer flex items-center justify-center shadow-xs"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
