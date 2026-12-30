import {build} from 'esbuild'
import {readFile,readdir} from 'node:fs/promises'
import * as catalog from 'three'

// Discover only the THREE exports actually used by renderers in this edition.
// Keep the loader and scene geometry in one cacheable file for file:// as well as https://.
export async function graphics(target,active){
  const fields=new Set(['WebGLRenderer','SRGBColorSpace','Color','PMREMGenerator','PerspectiveCamera','Scene','Group','TextureLoader','Mesh','PlaneGeometry','MeshBasicMaterial','Box3','Texture','Vector3','Vector2','WebGLRenderTarget','Vector4','Matrix4','Quaternion','MathUtils','DoubleSide','ClampToEdgeWrapping','RepeatWrapping','AdditiveBlending','NormalBlending','NoToneMapping','ACESFilmicToneMapping','PCFSoftShadowMap','LinearFilter','RGBAFormat'])
  for(const dir of ['src/art','src/cinema','src/chapters']){
    for(const file of await readdir(dir))if(file.endsWith('.js')&&(!active||active.has(dir+'/'+file))){
      const code=await readFile(dir+'/'+file,'utf8')
      for(const [,key]of code.matchAll(/\b(?:T|THREE)\.([A-Za-z_$][\w$]*)/g))if(key in catalog)fields.add(key)
    }
  }
  const contents=`import { ${[...fields].sort()} } from 'three'
    export const T={ ${[...fields].sort()} }
    export {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
    export {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
    export {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'`
  const result=await build({
    stdin:{contents,resolveDir:process.cwd(),loader:'js'},bundle:true,format:'iife',target,
    minify:true,write:false,legalComments:'inline',globalName:'AtlasStage',charset:'utf8'
  })
  return result.outputFiles[0].text
}
