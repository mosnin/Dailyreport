import TinySDF from '@mapbox/tiny-sdf'
const header = '#version 300 es\nprecision highp float;\n'
const xy =
  'uniform vec2 viewport;vec4 pos(vec2 p){return vec4((p/viewport*2.-1.)*vec2(1.,-1.),0.,1.);}'
function program(gl, vs, fs, sizes) {
  const p = gl.createProgram()
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, header + src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(p, s)
    gl.deleteShader(s)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p)
  const buffer = gl.createBuffer(),
    vao = gl.createVertexArray(),
    stride = sizes.reduce((a, b) => a + b, 0)
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  let offset = 0
  sizes.forEach((v, i) => {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, v, gl.FLOAT, false, stride * 4, offset * 4)
    gl.vertexAttribDivisor(i, 1)
    offset += v
  })
  return (data, w, h, count, mode = gl.TRIANGLE_STRIP) => {
    if (!data.length) return
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.useProgram(p)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STREAM_DRAW)
    gl.uniform2f(gl.getUniformLocation(p, 'viewport'), w, h)
    gl.drawArraysInstanced(mode, 0, count, data.length / stride)
  }
}
const quad = 'vec2 st=vec2(gl_VertexID%2,gl_VertexID/2);'
export function gpuRenderer() {
  const canvas = document.createElement('canvas'),
    gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
    })
  if (!gl) return null
  const paths = program(
    gl,
    xy +
      `layout(location=0)in vec4 ab;layout(location=1)in vec2 control; layout(location=2)in float power; out float a;
 void main(){float t=float(gl_VertexID)/16.;vec2 p=mix(mix(ab.xy,control,t),mix(control,ab.zw,t),t);gl_Position=pos(p);a=power;}`,
    'in float a;out vec4 c;void main(){c=vec4(.77,.79,.86,a);}',
    [4, 2, 1],
  )
  const points = program(
    gl,
    xy +
      `layout(location=0) in vec3 point;
       layout(location=1) in vec4 ink;
       out vec2 q;
       out vec4 tint;
       void main(){
         ${quad}
         q=st*2.-1.;
         tint=vec4(ink.rgb/255., ink.a);
         gl_Position=pos(point.xy+q*point.z);
       }`,
    `in vec2 q;
     in vec4 tint;
     out vec4 c;
     void main(){
       float d=length(q);
       float aa=max(fwidth(d),.012);
       c=vec4(tint.rgb,tint.a*(1.-smoothstep(1.-aa,1.+aa,d)));
     }`,
    [3, 4],
  )
  const labels = program(
    gl,
    xy +
      `layout(location=0)in vec4 rect;layout(location=1)in vec4 uv;layout(location=2)in float alpha;out float opacity;out vec2 v;void main(){opacity=alpha;${quad}v=uv.xy+st*uv.zw;gl_Position=pos(rect.xy+st*rect.zw);}`,
    `in vec2 v;in float opacity;uniform sampler2D atlas;out vec4 c;void main(){float s=texture(atlas,v).r;float w=fwidth(s);float ink=smoothstep(.75-w,.75+w,s);c=vec4(vec3(ink),opacity*smoothstep(.45-w,.45+w,s));}`,
    [4, 4, 1],
  )
  const sdf = new TinySDF({
    fontSize: 26,
    fontFamily: '"Inter Variable", Inter, sans-serif',
    buffer: 5,
    radius: 7,
  })
  const tex = gl.createTexture(),
    glyphs = new Map()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1024, 1024, 0, gl.RED, gl.UNSIGNED_BYTE, null)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.enable(gl.BLEND)
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  function glyph(ch) {
    if (!glyphs.has(ch)) {
      if (glyphs.size >= 400) return glyphs.get('?')
      const g = sdf.draw(ch),
        x = (glyphs.size % 20) * 50,
        y = Math.floor(glyphs.size / 20) * 50
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        x,
        y,
        g.width,
        g.height,
        gl.RED,
        gl.UNSIGNED_BYTE,
        new Uint8Array(g.data.buffer),
      )
      glyphs.set(ch, { ...g, x, y })
    }
    return glyphs.get(ch)
  }
  glyph('?')
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2')
  return {
    gl,
    timer,
    canvas,
    dispose: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
    draw(w, h, nodes, edges, text = [], scale = 1) {
      const width = Math.round(w * scale),
        height = Math.round(h * scale)
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      gl.viewport(0, 0, width, height)
      gl.clear(gl.COLOR_BUFFER_BIT)
      paths(edges, w, h, 17, gl.LINE_STRIP)
      const dots = [],
        chars = []
      for (const n of nodes) {
        const rgb = parseInt(n.color.slice(1), 16)
        dots.push(n.u, n.v, n.R, rgb >> 16, (rgb >> 8) & 255, rgb & 255, n.opacity ?? 1)
      }
      points(dots, w, h, 4)
      for (const { x, y, title, size, opacity = 1 } of text) {
        const ratio = size / 26,
          list = [...title].map(glyph)
        let left = x - list.reduce((s, g) => s + g.glyphAdvance * ratio, 0) / 2
        for (const g of list) {
          chars.push(
            left + (g.glyphLeft - 5) * ratio,
            y + (10 - 5 - g.glyphTop) * ratio,
            g.width * ratio,
            g.height * ratio,
            g.x / 1024,
            g.y / 1024,
            g.width / 1024,
            g.height / 1024,
            opacity,
          )
          left += g.glyphAdvance * ratio
        }
      }
      labels(chars, w, h, 4)
      return canvas
    },
  }
}
