import {buildPartHTML} from '../src/template.js';
import assert from 'node:assert/strict';
function render(part){
  const paths=new Set();
  const html=buildPartHTML(part,key=>{paths.add(key);return key});
  return {paths,html};
}
const all=render('all');
const pieces=[...'abcd'].map(render);
assert.equal(pieces.map(p=>p.html).join(''),all.html,'Split layout mismatch');
assert.deepEqual(new Set(pieces.flatMap(p=>[...p.paths])),all.paths);
console.log(JSON.stringify([...all.paths].sort()));
