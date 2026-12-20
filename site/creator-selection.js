import { element, state, update, restorePosition } from './common.js';
import { pageUrl, isCreatorId } from './site-state.js';
const wide=matchMedia('(min-width:641px)');
export function nextSelection(selected,id){return selected.includes(id)?selected.filter(x=>x!==id):selected.length<2?[...selected,id]:[selected[0],id];}
export function mountCreatorSelection({list,search}) {
 let rows=[],artist,selected=[],mounted,generation=0,session=null,renderList=()=>{},lastArtist;
 const chips=element('div',null,'selected-creators');
 const hint=element('p','2名の作家を選択すると、提供実績を比較できます。','comparison-hint');
 const parent=element('div',null,'sp-comparison-parent'),body=element('div',null,'sp-comparison-body'),open=element('button','作家を選択・変更');open.type='button';parent.append(open,body);
 let dialog,finish,modalBody,originalParent,originalNext,initial=true,pickerY=0;
 function values(){return new URLSearchParams(location.search);}
 function read(){selected=[...new Set((values().get('selected')??'').split(',').filter(isCreatorId))].slice(0,2);}
 function persist(){update({selected:selected.join(',')},{replace:true,keepPosition:true});}
 function target(){
  if(!selected.length)return null;
  if(selected.length===1)return pageUrl('/creators/detail/',{artist_id:artist,creator_id:selected[0]});
  const active=values().get('detail');
  const previous=history.state?.shell?.trail?.findLast(entry=>entry.url?.startsWith('/compare/'));
  if(previous)session=new URL(previous.url,location.origin);
  if(active?.startsWith('/compare/'))session=new URL(active,location.origin);
  if(!session)session=new URL(pageUrl('/compare/',{include_cover:'1'}),location.origin);
  session.searchParams.set('artist_id',artist);session.searchParams.set('creator_id',selected[0]);session.searchParams.set('partner_id',selected[1]);
  return session.pathname+session.search;
 }
 async function showSP(url){
  const ticket=++generation;mounted?.destroy();mounted=null;body.replaceChildren();
  if(!url){body.textContent='比較する作家を選択してください。';return;}
  body.textContent='データを読み込んでいます。';const u=new URL(url,location.origin);
  try{const factory=u.pathname==='/compare/'?(await import('./creator-compare-body.js')).mountCreatorComparison:(await import('./creator-detail-body.js')).mountCreatorDetail;
   if(ticket!==generation||wide.matches)return;
   mounted=factory(body,{onRendered:restorePosition,onChange:patch=>{for(const [key,value] of Object.entries(patch))value==null?u.searchParams.delete(key):u.searchParams.set(key,value);const current=new URL(location);current.searchParams.set('detail',u.pathname+u.search);history.replaceState(history.state,'',current);},onInvalid:()=>{selected=[];persist();apply();}});
   await mounted.render(Object.fromEntries(u.searchParams),u.searchParams);
  }catch{if(ticket!==generation)return;body.replaceChildren(element('p','詳細を読み込めませんでした。'));const retry=element('button','再読み込み');retry.onclick=()=>location.reload();body.append(retry);}
 }
 function apply(){
  const url=target();if(selected.length<2)session=null;
  persist();sync();renderList();
  if(wide.matches)document.dispatchEvent(new CustomEvent('creator-selection-navigation',{detail:{url}}));
  else {const u=new URL(location);url?u.searchParams.set('detail',url):u.searchParams.delete('detail');history.replaceState(history.state,'',u);if(!dialog?.open)showSP(url);}
 }
 function choose(id){selected=nextSelection(selected,id);apply();}
 function sync(){
  chips.replaceChildren(...selected.map((id,i)=>{const chip=element('span',null,'selected-creator');chip.dataset.slot=i;chip.append(element('span',rows.find(r=>r.creator_id===id)?.creator_name??id));const remove=element('button','×');remove.type='button';remove.setAttribute('aria-label',(rows.find(r=>r.creator_id===id)?.creator_name??id)+'の選択を解除');remove.onclick=()=>choose(id);chip.append(remove);return chip;}));
  list.querySelectorAll('[data-creator-id]').forEach(node=>{const slot=selected.indexOf(node.dataset.creatorId);node.setAttribute('aria-pressed',String(slot>=0));node.dataset.slot=slot;});
  if(!search)list.querySelectorAll('li').forEach(li=>{const id=li.querySelector('[data-creator-id]')?.dataset.creatorId;const slot=selected.indexOf(id);li.dataset.slot=slot;const check=li.querySelector('input[type=checkbox]');if(check)check.checked=slot>=0;});
  if(finish)finish.textContent=selected.length===2?'比較結果を表示':selected.length===1?'作家詳細を表示':'閉じる';
 }
 function setupModal(){
  if(dialog)return;
  const left=document.querySelector('.screen-left');originalParent=left.parentNode;originalNext=left.nextSibling;
  dialog=element('dialog',null,'creator-selection-dialog');dialog.setAttribute('aria-label','作家を選択');
  const top=element('div',null,'picker-toolbar'),heading=element('h2','作家を選択'),close=element('button','×');close.type='button';close.setAttribute('aria-label','選択を反映して閉じる');top.append(heading,close);
  modalBody=element('div',null,'picker-body');finish=element('button','閉じる','picker-finish');finish.type='button';dialog.append(top,modalBody,finish);document.body.append(dialog);originalParent.before(parent);
  const commit=()=>{pickerY=modalBody.scrollTop;dialog.close();};close.onclick=finish.onclick=commit;
  dialog.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();commit();}},true);
  dialog.addEventListener('close',()=>{showSP(target());open.focus({preventScroll:true});});
  open.onclick=()=>{if(!document.querySelector('dialog[open]')){sync();const y=pickerY;dialog.showModal();document.querySelector('#query')?.focus({preventScroll:true});modalBody.scrollTop=y;}};
  dialog._left=left;
 }
 function layout(){
  if(!search)return;
  setupModal();
  if(wide.matches){if(dialog.open)dialog.close();originalParent.insertBefore(dialog._left,originalNext);parent.hidden=true;++generation;mounted?.destroy();mounted=null;}
  else{modalBody.append(dialog._left);parent.hidden=false;if(initial){initial=false;if(!selected.length&&!values().has('detail'))open.click();else showSP(values().get('detail')??target());}else if(!dialog.open)showSP(values().get('detail')??target());}
 }
 wide.addEventListener('change',layout);
 document.addEventListener('creator-selection-closed',()=>{selected=[];session=null;persist();sync();renderList();});
 document.addEventListener('list-artist-change',()=>{if(!search){selected=[];session=null;persist();sync();}else session=values().get('detail')?.startsWith('/compare/')?new URL(values().get('detail'),location.origin):session;});
 return {
  selected:()=>selected,
  choose,
  sync,
  connect(nextRows,nextArtist,redraw){
   rows=nextRows;artist=nextArtist;renderList=redraw;read();
   const changed=lastArtist&&lastArtist!==artist;lastArtist=artist;
   if(search){if(!chips.isConnected)document.querySelector('#query').closest('.lab-controls').append(chips);if(!hint.isConnected){const index=list.previousElementSibling;index?.matches('.creator-picker-index')?index.prepend(hint):list.before(hint);}
    if(changed){selected=selected.filter(id=>rows.some(r=>r.creator_id===id));update({q:null},{replace:true});document.querySelector('#query').value='';list.scrollTop=0;modalBody&&(modalBody.scrollTop=0);apply();}
   }else{if(!hint.isConnected){const index=list.previousElementSibling;index?.matches('.creator-picker-index')?index.prepend(hint):list.before(hint);}}
   sync();if(search)layout();
  },
  decorateRanking(){
   for(const row of list.querySelectorAll('li')){const link=row.querySelector('a[data-detail]');if(!link)continue;const id=new URL(link.href).searchParams.get('creator_id');link.dataset.creatorId=id;
    const checkbox=element('input');checkbox.type='checkbox';checkbox.className='compare-checkbox';checkbox.setAttribute('aria-label',link.textContent+'を比較対象として選択');checkbox.addEventListener('change',()=>choose(id));row.querySelector('.lab-rank').prepend(checkbox);
   }sync();
  },
  handleClick(event){if(!wide.matches||event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;const a=event.target.closest('a[data-creator-id]');if(a&&list.contains(a)){event.preventDefault();event.stopPropagation();choose(a.dataset.creatorId);}}
 };
}
