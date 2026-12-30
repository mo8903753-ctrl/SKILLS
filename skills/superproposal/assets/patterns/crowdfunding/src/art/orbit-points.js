const vertex = `
attribute vec4 point;
uniform vec4 view;
uniform float side;
varying vec4 tint;
varying vec2 circle;
void main() {
  float q = point.x * view.y + point.z * view.x;
  float depth = q * view.z + point.y * view.w;
  float x = point.x * view.x - point.z * view.y;
  float y = point.y * view.z - q * view.w;
  float shade = (min(11.,floor(max(depth,0.) * 12.)) + .5)/12.;
  float highlight = point.w;
  float radius = (.0015 + .00094 * shade) * (1. + .18 * highlight) * side;
  float size = ceil(2. * radius + 1.);
  vec4 regular = vec4(178./255.,148./255.,221./255.,.114+.29*shade);
  vec4 state = vec4(1.,139./255.,227./255.,.34+.65*shade);
  tint = mix(regular,state,highlight);
  circle = vec2(radius,size);
  gl_PointSize=size;
  gl_Position=vec4(x,y,depth > 0. ? 0. : 2.,1.);
}`
const fragment = `
precision mediump float;
varying vec4 tint;
varying vec2 circle;
void main() {
  float d = length(gl_PointCoord - .5)*circle.y;
  float a = tint.a * (1. - smoothstep(circle.x-.58,circle.x+.58,d));
  gl_FragColor = vec4(tint.rgb*a,a);
}`

function bind(gl,data){
  const gpu = gl.createProgram()
  function stage(type,source){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    gl.attachShader(gpu,shader)
    gl.deleteShader(shader)
  }
  stage(gl.VERTEX_SHADER,vertex)
  stage(gl.FRAGMENT_SHADER,fragment)
  gl.linkProgram(gpu)
  if(!gl.getProgramParameter(gpu,gl.LINK_STATUS)){
    gl.deleteProgram(gpu)
    return null
  }
  gl.useProgram(gpu)
  const view=gl.getUniformLocation(gpu,'view'),side=gl.getUniformLocation(gpu,'side')
  const buffer=gl.createBuffer(),pt=gl.getAttribLocation(gpu,'point')
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
  gl.enableVertexAttribArray(pt)
  gl.vertexAttribPointer(pt,4,gl.FLOAT,false,0,0)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  gl.clearColor(0,0,0,0)
  return {
    paint(lon,lat,n){
      gl.viewport(0,0,n,n)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform1f(side,n)
      gl.uniform4f(view,Math.cos(lon),Math.sin(lon),Math.cos(lat),Math.sin(lat))
      gl.drawArrays(gl.POINTS,0,data.length/4)
    },
    close(){
      gl.deleteBuffer(buffer)
      gl.deleteProgram(gpu)
    }
  }
}
const rad=Math.PI/180
export function dotProjector(placeholder,points,fallback){
  const el=placeholder.cloneNode(false)
  const gl=el.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true,powerPreference:'low-power'})
  if(!gl)return fallback(placeholder,points)
  let driver=bind(gl,points)
  if(!driver)return fallback(placeholder,points)
  let backup,prev=null,disposed=false
  const lose=e=>{
    e.preventDefault()
    if(disposed)return
    driver=null
    el.replaceWith(placeholder)
    backup=fallback(placeholder,points)
    if(prev)backup(...prev)
    prev=null
  }
  const restore=()=>{
    if(disposed)return
    driver=bind(gl,points)
    if(driver){
      placeholder.replaceWith(el)
      prev=null
      backup=null
    }
  }
  el.addEventListener('webglcontextlost',lose)
  el.addEventListener('webglcontextrestored',restore)
  el.dataset.projection='points'
  placeholder.replaceWith(el)
  function render(lon,lat,size){
    if(disposed)return
    if(!driver){backup?.(lon,lat,size);return}
    if(prev&&prev[2]===size&&Math.abs(lon-prev[0])+Math.abs(lat-prev[1])<.018)return
    if(el.width!==size)el.width=el.height=size
    driver.paint(lon*rad,lat*rad,size)
    prev=[lon,lat,size]
  }
  render.dispose=()=>{
    disposed=true
    el.removeEventListener('webglcontextlost',lose)
    el.removeEventListener('webglcontextrestored',restore)
    driver?.close()
    el.width=el.height=placeholder.width=placeholder.height=1
  }
  return render
}
