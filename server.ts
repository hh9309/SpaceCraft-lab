import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini SDK with User-Agent telemetry
let ai: GoogleGenAI | null = null;
try {
  if (process.env.GEMINI_API_KEY) {
    ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
} catch (error) {
  console.error("Failed to initialize Gemini SDK:", error);
}

// Support GLSL Shader generation endpoint
app.post("/api/generate-shader", async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required" });
    }

    if (!ai) {
      // Offline fallback
      const cleanPrompt = prompt.toLowerCase();
      let glsl = "";
      let explanation = "";

      if (cleanPrompt.includes("rainbow") || cleanPrompt.includes("wave")) {
        glsl = `// Generated Dynamic Color-wave GLSL shader (Offline Preset)
uniform mat4 u_MVP;
uniform float u_Time;
attribute vec4 a_Position;
varying vec4 v_Color;

void main() {
  vec4 wavePos = a_Position;
  wavePos.y += sin(a_Position.x * 3.0 + u_Time) * 0.15;
  gl_Position = u_MVP * wavePos;
  v_Color = vec4(sin(wavePos.xyz * 2.0 + u_Time) * 0.5 + 0.5, 1.0);
}`;
        explanation = "Adds a sine wave oscillation to vertex Y coordinates based on X positions and u_Time, generating rainbow colors.";
      } else if (cleanPrompt.includes("orbit") || cleanPrompt.includes("rotation") || cleanPrompt.includes("spin") || cleanPrompt.includes("twis")) {
        glsl = `// Generated Orbit Sine wave transform GLSL (Offline Preset)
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
        explanation = "Calculates a variable Y-dependent angle twisted over u_Time, swirling coordinates in a custom orbital rotation.";
      } else {
        glsl = `// Generated Standard Translation GLSL (Offline Preset)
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
        explanation = "Displaces coordinates linearly along the Y-axis using a breathing trigonometric scale factor.";
      }

      return res.json({ glsl, explanation, mode: "offline" });
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Generate WebGL vertex GLSL code for: ${prompt}.`,
      config: {
        systemInstruction: "You are an expert Graphics Shader generator. You output valid WebGL GLSL ES 1.0 vertex shaders conforming to JSON expectations.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            glsl: {
              type: Type.STRING,
              description: "Complete GLSL vertex shader. It MUST include: uniform mat4 u_MVP; attribute vec4 a_Position; varying vec4 v_Color; and standard main(). It optionally references uniform float u_Time; for animation."
            },
            explanation: {
              type: Type.STRING,
              description: "Brief summary of how the matrix or vector algebra creates the visual outcome (1 sentence)."
            }
          },
          required: ["glsl", "explanation"]
        }
      }
    });

    try {
      const parsed = JSON.parse(response.text.trim());
      res.json({ ...parsed, mode: "ai" });
    } catch (parseErr) {
      res.status(500).json({ error: "Failed to parse shader JSON structure from model." });
    }

  } catch (err: any) {
    console.error("Error generating shader:", err);
    res.status(500).json({ error: err.message || "Internal server error" });
  }
});

// Support AI tutor endpoint
app.post("/api/chat", async (req, res) => {
  try {
    const { messages, workspaceState } = req.body;

    if (!ai) {
      return res.status(500).json({
        error: "Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets."
      });
    }

    const systemInstruction = `You are the AI Spatial Computing Tutor in "SpaceCraft 3D".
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

    // Convert chat structure to Gemini chat format
    const contents = (messages || []).map((m: any) => {
      return {
        role: m.role === "user" ? "user" : "model",
        parts: [{ text: m.content }]
      };
    });

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents,
      config: {
        systemInstruction,
        temperature: 0.7,
      }
    });

    res.json({ text: response.text });
  } catch (err: any) {
    console.error("Error calling Gemini API:", err);
    res.status(500).json({ error: err.message || "Internal server error" });
  }
});

async function startServer() {
  // Vite hot-rebuilding / dev middleware setup for assets and SPA router
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[SpaceCraft Server] running at http://localhost:${PORT}`);
  });
}

startServer();
