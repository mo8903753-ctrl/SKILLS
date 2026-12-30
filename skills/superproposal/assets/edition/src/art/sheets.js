import {mediaPath} from '../core/ui.js'
export const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
// Assemble a texture from this project's photos, keeping decoded uploads bounded.
export async function contactSheet(paths,cols,width,height,draw,dead){
 const canvas=document.createElement('canvas')
 canvas.width=width*cols;canvas.height=height*Math.ceil(paths.length/cols)
 const ctx=canvas.getContext('2d',{alpha:false})
 let cursor=0
 async function next(){
   while(cursor<paths.length&&!dead()){
     const i=cursor++,image=new Image()
     image.decoding='async';image.src=mediaPath(paths[i])
     try{await image.decode()}catch{}
     if(dead())return
     ctx.save();ctx.translate((i%cols)*width,Math.floor(i/cols)*height)
     ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip()
     ctx.fillStyle='#11295f';ctx.fillRect(0,0,width,height)
     if(image.naturalWidth)draw(ctx,image,i,width,height)
     ctx.restore()
   }
 }
 await Promise.all(Array.from({length:4},next))
 return canvas
}
export function drawCover(ctx,image,i,w,h){
 const scale=Math.max(w/image.naturalWidth,h/image.naturalHeight)
 const dw=image.naturalWidth*scale,dh=image.naturalHeight*scale
 ctx.drawImage(image,(w-dw)/2,(h-dh)/2,dw,dh)
}
