/* Real WebGL2 / GLSL 8-Shader Viral Transition & FX Lab (with Canvas2D fallback) */
(function (global) {
  "use strict";

  const VERT_SRC = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      vUv.y = 1.0 - vUv.y;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const SHADERS = [
    {
      id: "liquid_wave",
      name: "Liquid Displacement Wave",
      tag: "Viral Transition",
      frag: `
        precision mediump float;
        uniform sampler2D uTexA;
        uniform sampler2D uTexB;
        uniform float uProgress;
        uniform float uTime;
        uniform float uBeat;
        varying vec2 vUv;
        void main() {
          float p = clamp(uProgress, 0.0, 1.0);
          float amp = sin(p * 3.14159265) * (0.09 + uBeat * 0.05);
          vec2 wave = vec2(
            sin(vUv.y * 14.0 + uTime * 4.0) * amp,
            cos(vUv.x * 12.0 - uTime * 3.5) * amp * 0.7
          );
          vec4 ca = vec4(
            texture2D(uTexA, vUv + wave * 1.15).r,
            texture2D(uTexA, vUv + wave).g,
            texture2D(uTexA, vUv + wave * 0.85).b,
            1.0
          );
          vec4 cb = vec4(
            texture2D(uTexB, vUv - wave * 1.15).r,
            texture2D(uTexB, vUv - wave).g,
            texture2D(uTexB, vUv - wave * 0.85).b,
            1.0
          );
          float mask = smoothstep(p - 0.16, p + 0.16, vUv.x + sin(vUv.y * 10.0) * 0.06);
          gl_FragColor = mix(cb, ca, mask);
        }
      `
    },
    {
      id: "whip_pan",
      name: "Anamorphic Whip Pan",
      tag: "Fast Cut +36%",
      frag: `
        precision mediump float;
        uniform sampler2D uTexA;
        uniform sampler2D uTexB;
        uniform float uProgress;
        uniform float uBeat;
        varying vec2 vUv;
        void main() {
          float p = clamp(uProgress, 0.0, 1.0);
          float blur = sin(p * 3.14159265) * (0.06 + uBeat * 0.03);
          float shift = p;
          vec4 sum = vec4(0.0);
          for (int i = -3; i <= 3; i++) {
            float fi = float(i) * blur * 0.35;
            float x = fract(vUv.x + shift + fi);
            vec4 sampleCol = (vUv.x + shift + fi < 1.0)
              ? texture2D(uTexA, vec2(x, vUv.y))
              : texture2D(uTexB, vec2(x, vUv.y));
            sum += sampleCol;
          }
          vec4 col = sum / 7.0;
          col.rgb += vec3(0.28, 0.09, 0.05) * sin(p * 3.14159265) * 0.65;
          gl_FragColor = vec4(col.rgb, 1.0);
        }
      `
    },
    {
      id: "rgb_split",
      name: "RGB Chromatic Beat Split",
      tag: "Pattern Interrupt",
      frag: `
        precision mediump float;
        uniform sampler2D uTexA;
        uniform sampler2D uTexB;
        uniform float uProgress;
        uniform float uBeat;
        varying vec2 vUv;
        void main() {
          float p = clamp(uProgress, 0.0, 1.0);
          float k = (sin(p * 3.14159265) * 0.045) + uBeat * 0.025;
          vec2 dir = (vUv - 0.5) * k * 2.2;
          vec4 a = vec4(
            texture2D(uTexA, vUv + dir).r,
            texture2D(uTexA, vUv).g,
            texture2D(uTexA, vUv - dir).b,
            1.0
          );
          vec4 b = vec4(
            texture2D(uTexB, vUv - dir).r,
            texture2D(uTexB, vUv).g,
            texture2D(uTexB, vUv + dir).b,
            1.0
          );
          gl_FragColor = mix(a, b, smoothstep(0.25, 0.75, p));
        }
      `
    },
    {
      id: "anime_pop",
      name: "Anime Halftone Aura",
      tag: "Freeze Frame",
      frag: `
        precision mediump float;
        uniform sampler2D uTexA;
        uniform sampler2D uTexB;
        uniform float uProgress;
        uniform float uBeat;
        varying vec2 vUv;
        void main() {
          float p = clamp(uProgress, 0.0, 1.0);
          vec4 base = mix(texture2D(uTexA, vUv), texture2D(uTexB, vUv), smoothstep(0.35, 0.65, p));
          vec3 poster = floor(base.rgb * 5.0 + 0.5) / 5.0;
          vec2 eps = vec2(0.004, 0.004);
          float lumC = dot(base.rgb, vec3(0.299, 0.587, 0.114));
          float lumX = dot(mix(texture2D(uTexA, vUv + vec2(eps.x, 0.0)), texture2D(uTexB, vUv + vec2(eps.x, 0.0)), smoothstep(0.35, 0.65, p)).rgb, vec3(0.299, 0.587, 0.114));
          float lumY = dot(mix(texture2D(uTexA, vUv + vec2(0.0, eps.y)), texture2D(uTexB, vUv + vec2(0.0, eps.y)), smoothstep(0.35, 0.65, p)).rgb, vec3(0.299, 0.587, 0.114));
          float edge = smoothstep(0.06, 0.16, abs(lumC - lumX) + abs(lumC - lumY));
          float dots = step(0.45, sin(vUv.x * 160.0) * sin(vUv.y * 280.0));
          vec3 aura = mix(vec3(1.0, 0.35, 0.21), vec3(0.08, 0.85, 0.71), vUv.y);
          vec3 outCol = mix(poster, poster * (0.86 + 0.14 * dots), 0.35);
          outCol = mix(outCol, aura, edge * (0.65 + uBeat * 0.35));
          gl_FragColor = vec4(outCol, 1.0);
        }
      `
    },
    {
      id: "zoom_burn",
      name: "Zoom Burn Beat Flash",
      tag: "Velocity Drop",
      frag: `
        precision mediump float;
        uniform sampler2D uTexA;
        uniform sampler2D uTexB;
        uniform float uProgress;
        uniform float uBeat;
        varying vec2 vUv;
        void main() {
          float p = clamp(uProgress, 0.0, 1.0);
          float flash = pow(sin(p * 3.14159265), 2.0);
          vec2 uvA = (vUv - 0.5) / (1.0 + p * 0.55) + 0.5;
          vec2 uvB = (vUv - 0.5) * (1.0 + (1.0 - p) * 0.45) + 0.5;
          vec4 ca = texture2D(uTexA, clamp(uvA, 0.0, 1.0));
          vec4 cb = texture2D(uTexB, clamp(uvB, 0.0, 1.0));
          vec3 col = mix(ca.rgb, cb.rgb, smoothstep(0.35, 0.65, p));
          col += vec3(1.0, 0.52, 0.28) * (flash * 0.68 + uBeat * 0.22);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    },
    {
      id: "vhs_glitch",
      name: "CRT VHS 90s Microdrama",
      tag: "90s Retro",
      frag: `
        precision mediump float;
        uniform sampler2D uTexA;
        uniform sampler2D uTexB;
        uniform float uProgress;
        uniform float uTime;
        uniform float uBeat;
        varying vec2 vUv;
        void main() {
          float p = clamp(uProgress, 0.0, 1.0);
          float band = step(0.88, fract(sin(floor(vUv.y * 28.0) * 91.7 + floor(uTime * 12.0)) * 43758.5453));
          float tear = band * (0.04 + uBeat * 0.03) * sin(uTime * 40.0);
          vec2 uv = vec2(fract(vUv.x + tear), vUv.y);
          vec4 ca = texture2D(uTexA, uv);
          vec4 cb = texture2D(uTexB, uv);
          vec3 col = mix(ca.rgb, cb.rgb, smoothstep(0.3, 0.7, p));
          float scan = 0.90 + 0.10 * sin(vUv.y * 420.0);
          col *= scan;
          col.r = mix(col.r, texture2D(uTexB, uv + vec2(0.008, 0.0)).r, 0.35);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    },
    {
      id: "thermal_aura",
      name: "Thermal Neon Silhouette",
      tag: "Neural CutOut",
      frag: `
        precision mediump float;
        uniform sampler2D uTexA;
        uniform sampler2D uTexB;
        uniform float uProgress;
        uniform float uBeat;
        varying vec2 vUv;
        void main() {
          float p = clamp(uProgress, 0.0, 1.0);
          vec3 c = mix(texture2D(uTexA, vUv).rgb, texture2D(uTexB, vUv).rgb, p);
          float l = clamp(dot(c, vec3(0.299, 0.587, 0.114)) + uBeat * 0.12, 0.0, 1.0);
          vec3 cold = vec3(0.04, 0.06, 0.12);
          vec3 mid = vec3(0.08, 0.85, 0.71);
          vec3 hot = vec3(1.0, 0.35, 0.21);
          vec3 peak = vec3(0.96, 0.73, 0.26);
          vec3 heat = l < 0.4 ? mix(cold, mid, l / 0.4) : (l < 0.75 ? mix(mid, hot, (l - 0.4) / 0.35) : mix(hot, peak, (l - 0.75) / 0.25));
          gl_FragColor = vec4(mix(c, heat, 0.72), 1.0);
        }
      `
    },
    {
      id: "kaleido_pulse",
      name: "Kaleidoscope Beat Mirror",
      tag: "Loop Hypnosis",
      frag: `
        precision mediump float;
        uniform sampler2D uTexA;
        uniform sampler2D uTexB;
        uniform float uProgress;
        uniform float uTime;
        uniform float uBeat;
        varying vec2 vUv;
        void main() {
          float p = clamp(uProgress, 0.0, 1.0);
          vec2 d = vUv - 0.5;
          float r = length(d);
          float ang = atan(d.y, d.x) + uTime * 0.45 + p * 1.57;
          float seg = 3.14159265 / 3.0;
          ang = abs(mod(ang, seg) - seg * 0.5);
          vec2 kuv = vec2(cos(ang), sin(ang)) * r * (1.0 - uBeat * 0.15) + 0.5;
          vec4 ca = texture2D(uTexA, clamp(kuv, 0.0, 1.0));
          vec4 cb = texture2D(uTexB, clamp(kuv, 0.0, 1.0));
          gl_FragColor = mix(ca, cb, smoothstep(0.25, 0.75, p));
        }
      `
    }
  ];

  function createDemoCanvas(variant) {
    const c = document.createElement("canvas");
    c.width = 480;
    c.height = 854;
    const ctx = c.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, c.width, c.height);
    if (variant === "A") {
      g.addColorStop(0, "#101622");
      g.addColorStop(0.5, "#1f1215");
      g.addColorStop(1, "#ff5a36");
    } else {
      g.addColorStop(0, "#0b1a1c");
      g.addColorStop(0.5, "#122629");
      g.addColorStop(1, "#14d9b5");
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);

    // Bold geometric editorial silhouette + typography
    ctx.fillStyle = variant === "A" ? "rgba(255,255,255,0.12)" : "rgba(245,185,66,0.18)";
    ctx.beginPath();
    ctx.arc(c.width * 0.5, c.height * 0.42, 145, 0, Math.PI * 2);
    ctx.fill();

    // Stylized silhouette figure
    ctx.fillStyle = "#0b0d10";
    ctx.beginPath();
    ctx.arc(c.width * 0.5, c.height * 0.34, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(c.width * 0.5, c.height * 0.54, 108, 130, 0, Math.PI, 0, false);
    ctx.fill();

    ctx.strokeStyle = variant === "A" ? "#14d9b5" : "#ff5a36";
    ctx.lineWidth = 6;
    ctx.strokeRect(28, 28, c.width - 56, c.height - 56);

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "900 44px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif";
    ctx.fillText(variant === "A" ? "BEFORE DROP" : "BEAT IMPACT", c.width / 2, 135);
    ctx.font = "800 22px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = variant === "A" ? "#f5b942" : "#0b0d10";
    ctx.fillText(variant === "A" ? "SCENE A · 132 BPM" : "SCENE B · CUTOUT LOCKED", c.width / 2, c.height - 95);
    return c;
  }

  function create(canvas) {
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    const state = {
      shaderId: SHADERS[0].id,
      progress: 0.48,
      beat: 0.0,
      time: 0,
      srcA: createDemoCanvas("A"),
      srcB: createDemoCanvas("B"),
      webglReady: Boolean(gl),
      compiledCount: 0,
      programs: {}
    };

    if (!gl) {
      return {
        state,
        setShader(id) { state.shaderId = id; },
        setProgress(p) { state.progress = p; },
        setBeat(b) { state.beat = b; },
        setSources(a, b) { if (a) state.srcA = a; if (b) state.srcB = b; },
        render(t) {
          const ctx = canvas.getContext("2d");
          if (!ctx) return;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.globalAlpha = 1 - state.progress;
          ctx.drawImage(state.srcA, 0, 0, canvas.width, canvas.height);
          ctx.globalAlpha = state.progress;
          ctx.drawImage(state.srcB, 0, 0, canvas.width, canvas.height);
          ctx.globalAlpha = 1;
        }
      };
    }

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const err = gl.getShaderInfoLog(sh);
        gl.deleteShader(sh);
        throw new Error("GLSL compile error: " + err);
      }
      return sh;
    }

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    for (const s of SHADERS) {
      const fs = compile(gl.FRAGMENT_SHADER, s.frag);
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error("GLSL link error: " + gl.getProgramInfoLog(prog));
      }
      state.programs[s.id] = prog;
      state.compiledCount++;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

    function makeTex(unit, img) {
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      return tex;
    }

    const texA = makeTex(0, state.srcA);
    const texB = makeTex(1, state.srcB);

    function uploadSources() {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texA);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, state.srcA);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texB);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, state.srcB);
    }

    return {
      state,
      setShader(id) { if (state.programs[id]) state.shaderId = id; },
      setProgress(p) { state.progress = Math.max(0, Math.min(1, Number(p))); },
      setBeat(b) { state.beat = Math.max(0, Math.min(1, Number(b))); },
      setSources(a, b) {
        if (a) state.srcA = a;
        if (b) state.srcB = b;
        uploadSources();
      },
      render(nowMs) {
        state.time = (nowMs || performance.now()) * 0.001;
        const prog = state.programs[state.shaderId] || state.programs[SHADERS[0].id];
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.useProgram(prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        const loc = gl.getAttribLocation(prog, "aPos");
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texA);
        gl.uniform1i(gl.getUniformLocation(prog, "uTexA"), 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, texB);
        gl.uniform1i(gl.getUniformLocation(prog, "uTexB"), 1);

        gl.uniform1f(gl.getUniformLocation(prog, "uProgress"), state.progress);
        gl.uniform1f(gl.getUniformLocation(prog, "uTime"), state.time);
        gl.uniform1f(gl.getUniformLocation(prog, "uBeat"), state.beat);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
    };
  }

  function exportGlsl(id) {
    const found = SHADERS.find((s) => s.id === id) || SHADERS[0];
    return found.frag.trim();
  }

  global.ShaderLab = { SHADERS, create, createDemoCanvas, exportGlsl };
})(window);
