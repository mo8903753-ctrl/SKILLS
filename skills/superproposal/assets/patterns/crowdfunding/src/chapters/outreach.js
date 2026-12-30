import {hero} from '../core/ui.js'
import * as warp from '../art/warp.js'
import {actionPlan} from '../model/actions.js'
import {featureSlot,campaignIds} from '../art/folio.js'

export const optical={markup:warp.markup,mount:warp.mount}
import {scene} from '../cinema/program.js'
export function outreach(p){return [
 hero('gallery',4,'待填','folio',852,{mobile:963,tone:'#f5f5f8',parts:[['previews','待填',.22],...actionPlan(p).map((v,i)=>[campaignIds[i],v.id==='retarget'?'待填':v.name+'待填',featureSlot[i]])]}),
 hero('creative',4,'待填','optical',114,{tone:'#f5f5f8',spot:.32}),
 hero('album',4,'待填','exhibit',118,{mobile:128,tone:'#f5f5f8',spot:.045,parts:[['wall','待填',.926]]}),
 ...['spend','allocation','markets','audiences','benchmark'].map(id=>scene(id,4))
]}
