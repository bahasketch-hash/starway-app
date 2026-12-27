/**
 * Shared WebGL green-screen chroma-key renderer used by both
 * the Lounis map/3D avatar and the Starway chest opening animation.
 */
export function createChromaKeyRenderer(canvas, video, { cropSquare = false } = {}) {
  if (!canvas || !video) return null;
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false })
    || canvas.getContext('experimental-webgl', { alpha: true, premultipliedAlpha: false });
  if (!gl) return null;

  const vsSrc = `
    attribute vec2 a_pos;
    attribute vec2 a_uv;
    varying vec2 v_uv;
    void main() {
      gl_Position = vec4(a_pos, 0.0, 1.0);
      v_uv = a_uv;
    }
  `;
  const fsSrc = `
    precision mediump float;
    uniform sampler2D u_tex;
    uniform vec4 u_crop;
    varying vec2 v_uv;
    void main() {
      vec2 uv = vec2(mix(u_crop.x, u_crop.z, v_uv.x), mix(u_crop.y, u_crop.w, v_uv.y));
      vec4 col = texture2D(u_tex, uv);
      float maxRB = max(col.r, col.b);
      float greenness = col.g - maxRB;
      float keyMask = smoothstep(0.05, 0.17, greenness) * smoothstep(0.12, 0.25, col.g);
      float alpha = 1.0 - keyMask;
      float spill = smoothstep(0.0, 0.14, greenness);
      col.g = mix(col.g, min(col.g, maxRB * 0.96 + 0.02), spill);
      gl_FragColor = vec4(col.rgb * alpha, alpha);
    }
  `;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
    -1, -1, 0, 1,
     1, -1, 1, 1,
    -1,  1, 0, 0,
     1,  1, 1, 0
  ]), gl.STATIC_DRAW);

  const aPos = gl.getAttribLocation(prog, 'a_pos');
  const aUv = gl.getAttribLocation(prog, 'a_uv');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(aUv);
  gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 16, 8);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const uCrop = gl.getUniformLocation(prog, 'u_crop');
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return () => {
    if (video.readyState < 2) return;
    const vw = video.videoWidth || 1;
    const vh = video.videoHeight || 1;
    let u0 = 0, v0 = 0, u1 = 1, v1 = 1;
    if (cropSquare) {
      if (vw > vh) {
        const span = vh / vw;
        u0 = 0.5 - span * 0.5;
        u1 = 0.5 + span * 0.5;
      } else if (vh > vw) {
        const span = vw / vh;
        v0 = 0.5 - span * 0.5;
        v1 = 0.5 + span * 0.5;
      }
    } else if (canvas.width !== vw || canvas.height !== vh) {
      canvas.width = vw;
      canvas.height = vh;
    }

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(uCrop, u0, v0, u1, v1);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}
