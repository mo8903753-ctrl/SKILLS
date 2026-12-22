// Product, hands and the original brand render share one camera projection.
window.initFormation = function (host) {
  const canvas = host.querySelector("canvas"),
    plate = host.querySelector("img");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
    powerPreference: "low-power",
  });

  let progress = 0,
    ready = false,
    lastRendered = -1;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (a, b, n) => {
    const u = clamp((n - a) / (b - a));
    return u * u * (3 - 2 * u);
  };
  function draw(t) {
    progress = t;
    if (t < 0 || t > 1.85 || document.hidden) return;
    if (ready && !reduced.matches) render();
    else {
      host.classList.remove("live");
      const arrive = ease(0, 0.1, t),
        metal = ease(0.7, 0.98, t);
      host.style.setProperty("--reveal", metal);
      host.style.setProperty("--original", arrive * (1 - metal));
    }
  }
  if (!gl) return draw;
  let under, grip, surface, plane, count;
  const vertexHeader = `#version 300 es
 precision highp float;
 layout(location=0) in vec2 uv;
 uniform vec2 span, anchor;
 uniform float t;
 const vec2 imageSize=vec2(1672.,941.);
 const vec2 center=vec2(814.,473.);
 vec4 project(vec2 p){return vec4(((p-center)/span+anchor-.5)*vec2(2.,-2.),0.,1.);}
 `;
  const fragmentHeader = `#version 300 es
 precision highp float;

 out vec4 outColor;
 uniform sampler2D photo,relief;
 uniform float t;
 const vec2 center=vec2(814.,473.);
 const vec2 imageSize=vec2(1672.,941.);
 `;
  function shader(kind, src) {
    const sh = gl.createShader(kind);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  }
  function build(vert, frag) {
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, vertexHeader + vert));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragmentHeader + frag));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(program));
    const u = {};
    for (let key of ["span", "anchor", "t", "photo", "relief", "brand", "hand"])
      u[key] = gl.getUniformLocation(program, key);
    gl.useProgram(program);
    gl.uniform1i(u.photo, 0);
    gl.uniform1i(u.relief, 1);
    gl.uniform1i(u.brand, 2);
    return { program, u };
  }
  function makeGrid(cols, rows) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const data = new Float32Array((cols + 1) * (rows + 1) * 2),
      inds = new Uint32Array(cols * rows * 6);
    let j = 0,
      k = 0;
    for (let y = 0; y <= rows; y++)
      for (let x = 0; x <= cols; x++) {
        data[j++] = x / cols;
        data[j++] = y / rows;
        if (x * y === 0) continue;
        const pos = y * (cols + 1) + x,
          prev = pos - cols - 1;
        inds.set([prev - 1, prev, pos, pos, pos - 1, prev - 1], k);
        k += 6;
      }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, inds, gl.STATIC_DRAW);
    return vao;
  }
  function texture(unit, img) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
  }
  function initialize(depth) {
    texture(0, plate);
    texture(1, depth);
    texture(2, brand);
    plane = makeGrid(1, 1);
    surface = makeGrid(138, 116);
    count = 138 * 116 * 6;
    under = build(
      `
   out vec2 xy;
   void main(){xy=(uv-anchor)*span;gl_Position=vec4((uv-.5)*vec2(2.,-2.),0.,1.);}`,
      `

   in vec2 xy;
   uniform sampler2D brand;

   // Project the unobstructed side of the disc from the 2880 x 1800 brand image.
   // Only two sectors at the edge are hidden by fingers in this source.
   vec3 preview(vec2 p){
      vec2 source=p*138.5;
      vec2 origin=vec2(2175.5,494.5);
      vec2 dims=vec2(2880.,1800.);
      vec3 a=texture(brand,(origin+source)/dims).rgb;
      vec3 opposite=texture(brand,(origin+vec2(abs(source.x),-abs(source.y)))/dims).rgb;
      float sector=max(smoothstep(.59,.83,-p.x),smoothstep(.56,.78,p.y));
      return mix(a,opposite,sector*smoothstep(.75,.9,length(p)));
   }

   void main(){
    float start=smoothstep(0.,.098,t);
    float settle=smoothstep(.15,.72,t);
    float approach=smoothstep(.52,.706,t);
    // The tree page leaves a quiet neutral field. The camera holds on the form.
    vec3 paper=mix(vec3(.846,.851,.878),vec3(.924,.924,.929),smoothstep(-490.,460.,xy.y));
    float radial=length((xy-vec2(-34.,-108.))*vec2(.00098,.00132));
    vec3 shade=mix(vec3(.8,.745,.699),vec3(.20,.24,.30),smoothstep(.01,1.03,radial));
    shade*=1.-.25*smoothstep(130.,590.,xy.y);
    vec3 base=mix(paper,shade,settle);
    vec2 coord=(xy+center)/imageSize;
    vec3 photoRGB=texture(photo,coord).rgb;
    float edge=smoothstep(.0,.084,coord.y)*smoothstep(.0,.043,coord.x)*(1.-smoothstep(.957,1.,coord.x));
    // Keep one position and one diameter through the grip; the finish develops in place.
    float rest=smoothstep(.664,.843,t);
    vec3 stable=mix(base,photoRGB,rest*edge);
    float radius=mix(112.,115.6,start);
    vec2 p=xy/vec2(radius,radius*.978);
    float r=length(p);
    if(r<1.12) {
      float cover=1.-smoothstep(.96,1.079-.039*settle,r);
      vec3 frost=preview(p);
      float shadow=exp(-8.*length(p-vec2(-.1,-.93)))+.68*exp(-8.*length(p-vec2(-.92,-.42)))+.48*exp(-9.*length(p-vec2(.15,.98)));
      frost*=1.-.145*shadow*approach;
      float silver=smoothstep(.718,.981,t);
      // Transition the surface response from the lit edge to the brushed metal.
      float brushed=smoothstep(0.,1.,silver*1.25-.25*clamp(.53+.26*p.x+.29*p.y,0.,1.));
      stable=mix(stable,frost,cover*start*(1.-brushed));
    }
    outColor=vec4(stable,1.);
   }`,
    );
    grip = build(
      `
   out vec2 tex;
   out float dark;
   uniform float hand;
   uniform sampler2D relief;
   mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
   void main(){
     bool left=hand<0.;
     vec2 px=vec2((left?160.:724.)+uv.x*(left?659.:884.),162.+uv.y*779.);
     tex=px/imageSize;
     vec3 mask=textureLod(relief,tex,0.).rgb;

     float up=smoothstep(left?.166:.133,left?.642:.61,t);
     float close=smoothstep(left?.502:.473,left?.71:.691,t);
     float travel=1.-up;

     float bend=sin(travel*3.141593);
     vec2 wrist=left?vec2(371,841):vec2(1270,750);
     float depth=mask.b*91.-23.;
     vec3 p=vec3(px-wrist,depth);
     // Wrist flexion, forearm roll, then opposition of finger and thumb.
     float tilt=hand*(.085*travel+.052*bend);
     p.yz=rot(.25*travel+.092*bend)*p.yz;
     p.xz=rot(tilt)*p.xz;
     p.xy=rot(hand*(.086*travel+.042*bend))*p.xy;
     vec2 knuckle=(left?vec2(536,540):vec2(1026,357))-wrist;
     float fingers=1.-smoothstep(left?518.:352.,left?628.:487.,px.y);
     float distal=smoothstep(0.,232.,-hand*(px.x-knuckle.x-wrist.x));
     p.xy=knuckle+rot(-hand*bend*(.136*fingers-.075)*distal)*(p.xy-knuckle);
     p.z-=depth+travel*98.;
     float focal=1760.;
     vec2 projected=wrist+p.xy*(focal/(focal-p.z));

     // Lift with space around the disc, then close the thumb and index from opposite sides.
     float mobile=1.-smoothstep(520.,1040.,span.x);
     float opening=left?126.:216.;
     float arc = opening*(1.-close) + bend*(left?32.:48.);
     // Raise from below even on narrow phones. Clear the rim before pinching it.
     float side=arc-mobile*smoothstep(.012,.59,travel)*(left?142.:177.);
     float lift=travel*(span.y*(1.-anchor.y)+308.)+bend*21.;
     projected+=vec2(hand*side,lift);

     dark=1.-travel*.22;
     gl_Position=project(projected);
    }`,
      `
    in vec2 tex;
    in float dark;
    uniform float hand;

    // Evaluate the two hidden edges in the photograph's own coordinates.
    // A smooth tangent at each knot avoids a kink while the grip closes.
    float arcY(float x, vec2 a, vec2 b, float m0, float m1){
      float w=b.x-a.x;
      float u=clamp((x-a.x)/w,0.,1.);
      return mix(a.y,b.y,u*u*(3.-2.*u))+w*u*(1.-u)*mix(m0,-m1,u);
    }

    float pad(float x,float press){
      vec2 a=vec2(746.,348.),b=vec2(767.,362.);
      vec2 c=vec2(799.,371.-press*5.4),d=vec2(850.,364.-press*.6);
      vec2 e=vec2(899.,386.),f=vec2(919.,388.);
      if(x<b.x)return arcY(x,a,b,1.25,.40);
      if(x<c.x)return arcY(x,b,c,.40,0.);
      if(x<d.x)return arcY(x,c,d,0.,.03);
      if(x<e.x)return arcY(x,d,e,.03,.33);
      if(x<f.x)return arcY(x,e,f,.33,.24);
      return arcY(x,f,vec2(941.,412.),.24,1.3);
    }

    float thumb(float x,float press){
      vec2 a=vec2(798.,581.8+press*5.2),b=vec2(858.,586.);
      vec2 c=vec2(920.,602.);
      if(x<b.x)return arcY(x,a,b,0.,.137);
      if(x<c.x)return arcY(x,b,c,.137,.285);
      return arcY(x,c,vec2(969.,613.),.285,.04);
    }

    void main(){
      vec2 m=texture(relief,tex).rg;
      float a=hand<0.?m.r:m.g;
      vec2 px=tex*imageSize;
      vec2 sampleAt=tex;
      float x=px.x, y=px.y;
      float press=smoothstep(.647,.723,t);
      float roll=0.;
      vec2 footprint=fwidth(px);
      if(hand>0. && x<978.){
        if(y<445. && x<942.){
          float edge=pad(x,press);
          float sd=edge-y;
          float roundTip=1.-smoothstep(750.,767.,x);
          sd=mix(sd,26.-length((px-vec2(770.9,334.))*vec2(1.,.938)),roundTip);
          float blend=(1.-smoothstep(908.,937.,x))*smoothstep(324.,331.,y);
          float aa=max(1.5,footprint.y*.86);
          a=mix(a,smoothstep(-aa,aa,sd),blend);
          // Continue skin from above the contact line, leaving the nail unchanged.
          float inset=(6.6+4.*(1.-press))*smoothstep(751.,784.,x);

          sampleAt.x+=1.6*roundTip*blend*(1.-smoothstep(0.,13.,sd))/imageSize.x;
          sampleAt.y-=(inset*blend*(1.-smoothstep(0.,28.,sd)))/imageSize.y;
          roll=blend*exp(-max(0.,sd)*.18);
        }
        if(y>540.){
          float tip=798.;
          float top=thumb(x,press);
          vec2 radii=vec2(37.,617.-top);
          vec2 point=(px-vec2(tip,617.))/radii;
          float sd=x<=tip?(1.-length(point))*radii.y:y-top;
          float blend=(1.-smoothstep(925.,965.,x))*(1.-smoothstep(623.,640.,y));
          float aa=max(1.6,max(footprint.x,footprint.y)*.9);
          a=mix(a,smoothstep(-aa,aa,sd),blend);
          // Wrap the underside into the occluded end of the right thumb.
          float around=1.-smoothstep(778.,819.,x);
          float base=thumb(x,1.);
          float shift=blend*(1.-smoothstep(0.,24.,sd));
          float sy=y+(base-top+7.)*shift;
          sampleAt.x=mix(x,807.+.18*(x-761.),around)/imageSize.x;
          sampleAt.y=mix(sy,617.+(y-617.)*.62,around)/imageSize.y;
          roll=blend*exp(-max(0.,sd)*.12);
        }
      }
      if(a<.002)discard;
      vec3 rgb=texture(photo,sampleAt).rgb*dark;
      rgb+=vec3(.085,.044,.035)*roll*(1.-.58*press);
      a*=1.-smoothstep(.807,.875,t);
      outColor=vec4(rgb*a,a);
    }`,
    );
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    ready = true;
    draw(progress);
  }
  let area = 0;
  function render() {
    if (!ready || document.hidden || reduced.matches || progress > 1.85) return;
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(1.6, devicePixelRatio, 2048 / Math.max(w, h));
    const dims = Math.round(w * ratio) * 10000 + Math.round(h * ratio);
    const resized = area !== dims;
    if (resized) {
      area = dims;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    const t = clamp(progress);
    if (lastRendered === t && !resized) return;
    lastRendered = t;

    const portrait = clamp((0.97 - w / h) / 0.51);
    const scale = Math.max(w / 1625, (h * (1 - 0.193 * portrait)) / 936);
    const sx = w / scale,
      sy = h / scale;
    const cy = 1 - Math.min(0.5, 464 / sy);
    const anchor = cy;
    const use = (shader) => {
      const u = shader.u;
      gl.useProgram(shader.program);
      gl.uniform2f(u.span, sx, sy);
      gl.uniform2f(u.anchor, 0.5, anchor);

      gl.uniform1f(u.t, t);
      return u;
    };
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindVertexArray(plane);

    use(under);
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_INT, 0);
    if (t > 0.124 && t < 0.875) {
      gl.bindVertexArray(surface);
      const u = use(grip);
      for (const hand of [1, -1]) {
        gl.uniform1f(u.hand, hand);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
      }
    }
    host.classList.add("live");
  }
  const brand = new Image();
  brand.src = "media/sample-original.webp";
  const depth = new Image();
  depth.src = "media/grip-depth.webp";
  Promise.all([depth.decode(), plate.decode(), brand.decode()])
    .then(() => initialize(depth))
    .catch((err) => {
      console.error("Camera scene", err);
      host.classList.remove("live");
    });
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    ready = false;
    host.classList.remove("live");
  });
  canvas.addEventListener("webglcontextrestored", () => {
    area = 0;
    lastRendered = -1;
    initialize(depth);
  });
  document.addEventListener("visibilitychange", () => draw(progress));
  return draw;
};
