import {hero} from '../core/ui.js'
import * as warp from '../art/warp.js'
import {actionPlan} from '../art/actions.js'
import {moments,campaignIds} from '../art/folio.js'

export const optical={markup:warp.markup,mount:warp.mount}
export {folio,exhibit} from '../art/folio.js'
export function outreach(p){return [
 hero('gallery',4,'获客路径','folio',852,{mobile:963,tone:'#f5f5f8',parts:[['previews','主要预算',.22],...actionPlan(p).map((v,i)=>[campaignIds[i],v.name,moments[i]])]}),
 hero('creative',4,'广告素材','optical',114,{tone:'#f5f5f8',spot:.32}),
 hero('album',4,'广告素材库','exhibit',118,{mobile:128,tone:'#f5f5f8',spot:.045,parts:[['wall','素材墙',.926]]}),

]}
