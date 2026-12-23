import { useEffect, useRef } from "react";

// ⬛ ЧЁРНЫЙ ЯЩИК: каркас, рисующий весь экран одним шейдером. Пока просто вставь.
const vertexShaderSource = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

// 👁 ВОТ ЭТО ЧИТАЙ — здесь живёт магия. Это твой шейдер.
const fragmentShaderSource = `#version 300 es
precision highp float;
uniform vec2 u_resolution;   // размер экрана в пикселях
uniform float u_time;        // время в секундах (пригодится позже)
out vec4 fragColor;

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * u_resolution) / u_resolution.y;
  float x = 0.2 + 0.1 * sin(u_time);
  float d1 = length(p - vec2(x, 0.0)) - 0.15;
  float d2 = length(p - vec2(-x, 0.0)) - 0.15;
  float d = smin(d1, d2, 0.3);
  float c = 1.0 - smoothstep(0.0, 2.0 / u_resolution.y, d);
  fragColor = vec4(c, c, 0.0, 1.0);
}`;

// ⬛ ЧЁРНЫЙ ЯЩИК до конца файла — плумбинг WebGL. Просто вставь.
function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) ?? "compile error");
  }
  return shader;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const gl = canvas.getContext("webgl2");
    if (!gl) {
      console.error("WebGL2 не поддерживается");
      return;
    }

    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertexShaderSource));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragmentShaderSource));
    gl.linkProgram(program);
    gl.useProgram(program);

    const uResolution = gl.getUniformLocation(program, "u_resolution");
    const uTime = gl.getUniformLocation(program, "u_time");

    function resize() {
      const dpr = Math.min(window.devicePixelRatio, 2);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      gl!.viewport(0, 0, canvas.width, canvas.height);
    }
    resize();
    window.addEventListener("resize", resize);

    let raf = 0;
    const start = performance.now();
    function frame() {
      gl!.uniform2f(uResolution, canvas.width, canvas.height);
      gl!.uniform1f(uTime, (performance.now() - start) / 1000);
      gl!.drawArrays(gl!.TRIANGLES, 0, 3);
      raf = requestAnimationFrame(frame);
    }
    frame();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} style={{ width: "100vw", height: "100vh", display: "block" }} />;
}