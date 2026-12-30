// Keep the complete map and original precision. Remove the cost of parsing a long
// list of number literals at startup, then decode it once when its scene warms.
import assert from 'node:assert/strict'
import {coast} from '../src/product/coast.js'

function encode(polygons){
  const data=[]
  const uint=n=>{
    assert.ok(Number.isSafeInteger(n)&&n>=0&&n<2**30)
    while(n>127){data.push(128+(n&127));n>>>=7}
    data.push(n)
  }
  const signed=n=>uint(n<0?(-n*2-1):n*2)
  for(const [code,...rings] of polygons){
    signed(code);uint(rings.length)
    for(const coords of rings){
      assert.equal(coords.length%2,0)
      uint(coords.length)
      coords.forEach((v,i)=>signed(v-(i>=2?coords[i-2]:0)))
    }
  }
  return Buffer.from(data).toString('base64')
}
function decode(source){
  const body=atob(source)
  let cursor=0
  function uint(){
    let n=0,bits=0,byte
    do{
      byte=body.charCodeAt(cursor++)
      n|=(byte&127)<<bits
      bits+=7
    }while(byte&128)
    return n
  }
  function signed(){
    const n=uint()
    return (n>>>1)^-(n&1)
  }
  const sets=[]
  while(cursor<body.length){
    let polygon=[signed()]
    const n=uint()
    for(let row=0;row<n;row++){
      let xy=new Array(uint())
      for(let j=0;j<xy.length;j++)xy[j]=(j>=2?xy[j-2]:0)+signed()
      polygon.push(xy)
    }
    sets.push(polygon)
  }
  return sets
}
export const packedWorld={
  name:'natural-earth',
  setup(build){
    build.onLoad({filter:/[\\/]product[\\/]coast\.js$/},()=>{
      const code=encode(coast)
      assert.deepEqual(decode(code),coast)
      return {loader:'js',contents:'let cache;const unpack='+decode.toString()+';export function mapPolygons(){return cache??(cache=unpack('+JSON.stringify(code)+'))}'}
    })
  }
}
