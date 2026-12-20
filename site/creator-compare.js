import { $, setupDetail, state, update, restorePosition } from './common.js';
import { mountCreatorComparison } from './creator-compare-body.js';
import { pageUrl } from './site-state.js';
setupDetail($('creator-back'),'creators');
const detail=mountCreatorComparison($('detail-body'),{
 onTitle:title=>{document.title=title+' | ハロプロ作家研究所';},
 onChange:patch=>update(patch,{replace:true,keepPosition:true}),
 onRendered:restorePosition,
 onInvalid:()=>location.replace(pageUrl('/search/',{tab:'creators',artist_id:state().artist_id}))
});
const render=()=>detail.render(state(),new URLSearchParams(location.search));
window.addEventListener('popstate',render);await render();
