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
uniform vec2 u_mouse;
out vec4 fragColor;

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

float map(vec3 p) {
  float x = 0.6 + 0.4 * sin(u_time);
  float d1 = length(p - vec3(x, 0.0, 0.0)) - 0.5;
  float d2 = length(p - vec3(-x, 0.0, 0.0)) - 0.5;
  float d3 = length(p - vec3(u_mouse.x * 3.0, u_mouse.y * 3.0, 0.0)) - 0.5;
  float d = smin(d1, d2, 0.5);
  return smin(d, d3, 0.5);
}

vec3 getNormal(vec3 p) {
  vec2 e = vec2(0.001, 0.0);
  return normalize(vec3(
    map(p + e.xyy) - map(p - e.xyy),
    map(p + e.yxy) - map(p - e.yxy),
    map(p + e.yyx) - map(p - e.yyx)
    ));
    }

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution) / u_resolution.y;
  vec3 ro = vec3(0.0, 0.0, -3.0);
  vec3 rd = normalize(vec3(uv, 1.0));

  float t = 0.0;
  for (int i = 0; i < 80; i++) {
    float d = map(ro + rd * t);
    if (d < 0.001 || t > 20.0) break;
    t += d;
    }

    vec3 color = vec3(133.0, 206.0, 209.0) / 255.0;
  if (t < 20.0) {
    vec3 p = ro + rd * t;
    vec3 n = getNormal(p);
    vec3 light = normalize(vec3(1.0, 1.0, -1.0));
    float diff = max(dot(n, light), 0.0);

    color = vec3(0.04, 0.08, 0.18) * (diff + 0.15);

    float spec = pow(max(dot(reflect(-light, n), -rd), 0.0), 32.0);
    color += vec3(1.0) * spec;

    float rim = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
    color += vec3(0.5, 0.8, 0.8) * rim;
  }
  fragColor = vec4(color, 1.0);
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

    const uMouse = gl.getUniformLocation(program, "u_mouse");
    let mouseX = 0;
    let smoothX = 0;
    let smoothY = 0;
    let mouseY = 0;
    function onMove(e: PointerEvent) {
      mouseX = (e.clientX - window.innerWidth / 2) / window.innerHeight;
      mouseY = -(e.clientY - window.innerHeight / 2) / window.innerHeight;
    }
    window.addEventListener("pointermove", onMove);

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
      smoothX += (mouseX - smoothX) * 0.2;
      smoothY += (mouseY - smoothY) * 0.2;
      gl!.uniform2f(uMouse, smoothX, smoothY);
      gl!.drawArrays(gl!.TRIANGLES, 0, 3);
      raf = requestAnimationFrame(frame);
    }
    frame();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return <canvas ref={canvasRef} style={{ width: "100vw", height: "100vh", display: "block" }} />;
}