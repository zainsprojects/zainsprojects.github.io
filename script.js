const canvas = document.getElementById("gradient-canvas");
const gl = canvas.getContext("webgl");

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  gl.viewport(0, 0, canvas.width, canvas.height);
}
window.addEventListener("resize", resize);
resize();

// Vertex Shader: Physically displaces the 80x80 3D grid vertices
const vsSource = `
  attribute vec2 a_position;
  uniform float u_time;
  varying vec2 v_uv;
  varying float v_elevation;

  float wave(vec2 p, float t) {
    float w1 = sin(p.x * 2.5 + t * 0.8) * cos(p.y * 2.0 + t * 0.6);
    float w2 = sin(p.x * 4.0 - t * 0.5 + p.y * 3.0) * 0.5;
    return (w1 + w2) * 0.18;
  }

  void main() {
    v_uv = a_position * 0.5 + 0.5;
    vec3 pos = vec3(a_position, 0.0);
    
    float elevation = wave(a_position, u_time);
    pos.y += elevation * 0.45;
    v_elevation = elevation;

    gl_Position = vec4(pos, 1.0);
  }
`;

// Fragment Shader: Colors the deformed mesh to match your reference image
const fsSource = `
  precision mediump float;
  varying vec2 v_uv;
  varying float v_elevation;

  void main() {
    float h = clamp(v_uv.y + v_elevation * 0.8, 0.0, 1.0);

    vec3 emberDark = vec3(0.32, 0.10, 0.01); // Deep burnt rust bottom
    vec3 emberMid  = vec3(0.72, 0.36, 0.08); // Warm sienna
    vec3 limeRidge = vec3(0.78, 0.91, 0.38); // Chartreuse wave crest
    vec3 cyanGlow  = vec3(0.46, 0.96, 0.95); // Bright cyan highlight
    vec3 cobaltTop = vec3(0.07, 0.35, 0.85); // Deep blue sky

    vec3 color = mix(emberDark, emberMid, smoothstep(0.0, 0.42, h));
    color = mix(color, limeRidge, smoothstep(0.40, 0.58, h));
    color = mix(color, cyanGlow,  smoothstep(0.56, 0.68, h));
    color = mix(color, cobaltTop, smoothstep(0.66, 0.95, h));

    gl_FragColor = vec4(color, 1.0);
  }
`;

function compileShader(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

const program = gl.createProgram();
gl.attachShader(program, compileShader(gl.VERTEX_SHADER, vsSource));
gl.attachShader(program, compileShader(gl.FRAGMENT_SHADER, fsSource));
gl.linkProgram(program);
gl.useProgram(program);

// Build dense 80x80 vertex grid with overscan (-1.2 to 1.2) so edges never pull away
const cols = 80;
const rows = 80;
const vertices = [];
const indices = [];

for (let y = 0; y <= rows; y++) {
  for (let x = 0; x <= cols; x++) {
    const u = (x / cols) * 2.4 - 1.2;
    const v = (y / rows) * 2.4 - 1.2;
    vertices.push(u, v);
  }
}

for (let y = 0; y < rows; y++) {
  for (let x = 0; x < cols; x++) {
    const i = y * (cols + 1) + x;
    indices.push(i, i + 1, i + cols + 1);
    indices.push(i + 1, i + cols + 2, i + cols + 1);
  }
}

const vbo = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);

const ibo = gl.createBuffer();
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

const posLoc = gl.getAttribLocation(program, "a_position");
gl.enableVertexAttribArray(posLoc);
gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

const timeLoc = gl.getUniformLocation(program, "u_time");

function render(now) {
  gl.uniform1f(timeLoc, now * 0.001);
  gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
  requestAnimationFrame(render);
}
requestAnimationFrame(render);