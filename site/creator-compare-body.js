import { createDetailRoot } from './detail-root.js';
import { compareCreators } from './creator-comparison-model.js';
import { categoryIds } from './creator-catalog-model.js';
import { ALL_ROLE_LABELS } from './creator-roles.js';
import { publishedArtists, isCreatorId, single, isPublished, pageUrl } from './site-state.js';
import { loadData, loadError } from './public-data.js';
import { element, detailLink } from './common.js';
import { collaborationLink, collaboratorRow } from './ranking-view.js';
import { mountPeriod } from './period-controls.js';
import { readCoverScope } from './cover-filter.js';
import { appendWorkMetadata } from './detail-work-metadata.js';
const labels=['すべて','作詞','作曲','作詞＆作曲','編曲'];
export function mountCreatorComparison(container, options={}) {
 const {root,find:$,signal,dispose,onDispose}=createDetailRoot(container,`
 <div class="pair-heading"><div><h1 id="compare-title">作家比較</h1><p class="pair-kind">作家比較</p></div><a id="collaboration-link" class="pair-switch" hidden>共同制作</a></div>
 <div class="compare-conditions"><label class="field">アーティスト<select id="compare-artist"></select></label>
 <div class="period-field"></div><label class="lab-cover"><input type="checkbox" id="compare-cover">カバー曲を含む</label></div>
 <p role="status" id="compare-status"></p><button id="compare-retry" hidden>再読み込み</button>
 <div id="compare-content"></div>`,options);
 let values={},generation=0,destroyed=false,params,yearCategory='all',view=matchMedia('(max-width:640px)').matches?'graph':'table',region='common';
 const media=matchMedia('(max-width:640px)');
 const artist=$('compare-artist');artist.append(...Object.entries(publishedArtists).map(([id,name])=>{const o=element('option',name);o.value=id;return o;}));
 const change=patch=>{Object.assign(values,patch);for(const [key,value] of Object.entries(patch)) value==null?params.delete(key):params.set(key,value);options.onChange?.(patch,{keepPosition:true});};
 const syncPeriod=mountPeriod(()=>render(),{host:root.querySelector('.period-field'),state:()=>values,update:change,prefix:$('compare-title').id+'-'});
 const field=(tag,text,cls)=>element(tag,text,cls);
 function section(title){const s=field('section');s.append(field('h2',title));return s;}
 function table(head,rows,cls){const t=field('table',null,cls);const h=t.createTHead().insertRow();head.forEach(x=>{const th=field('th',x);th.scope='col';h.append(th);});const b=t.createTBody();rows.forEach(cells=>{const row=b.insertRow();cells.forEach((x,i)=>{const cell=field(i?'td':'th',x);if(!i)cell.scope='row';row.append(cell);});});return t;}
 function draw(result,rankings,catalog){
  const names=new Map(rankings.categories.all.entries.map(x=>[x.creator_id,x.creator_name]));
  const ids=[values.creator_id,values.partner_id], name=ids.map(id=>names.get(id));
  $('compare-title').replaceChildren(...name.flatMap((n,i)=>{const span=field('span',n);span.dataset.slot=i;return i?[' × ',span]:[span];}));
  $('collaboration-link').href=pageUrl('/analysis/detail/',{artist_id:values.artist_id,creator_id:ids[0],partner_id:ids[1]});$('collaboration-link').hidden=false;options.onTitle?.(name.join(' と ')+'の比較');
  const content=$('compare-content');content.replaceChildren();
  const ranks=section('順位と提供曲数');
  ranks.append(table(['担当区分',...name],categoryIds.map((id,i)=>[labels[i],...result.creators.map(c=>{const m=c.categories[id];return `${m.rank==null?'－':m.rank+'位'} / ${m.work_count}曲`;})]),'compare-ranks'));content.append(ranks);
  const yearly=section('年別提供楽曲数');content.append(yearly);
  const tools=field('div',null,'compare-year-tools'),yearBody=field('div');yearly.append(tools,yearBody);
  const renderYear=()=>{
   tools.replaceChildren();
   for(const [i,id] of categoryIds.entries()){const b=field('button',labels[i]);b.type='button';b.dataset.category=id;b.setAttribute('aria-pressed',String(yearCategory===id));b.onclick=()=>{yearCategory=id;savePresentation();renderYear();};tools.append(b);}
   for(const type of ['table','graph']){const b=field('button',type==='table'?'表':'グラフ');b.type='button';b.dataset.view=type;b.setAttribute('aria-pressed',String(view===type));b.onclick=()=>{view=type;savePresentation();renderYear();};tools.append(b);}
   yearBody.replaceChildren();
   const all=result.creators[0].yearly.years;
   const indexes=all.map((_,i)=>i).filter(i=>!media.matches||result.creators[0].yearly.categories.all.cells[i].in_period);
   const value=(who,i)=>{const cell=result.creators[who].yearly.categories[yearCategory].cells[i];return cell.in_period?cell[values.include_cover==='1'?'included':'excluded']:null;};
   const totals=result.creators.map(c=>c.yearly.categories[yearCategory][values.include_cover==='1'?'included_total':'excluded_total']);
   if(view==='table'){
    const t=table(['年',...name],[...indexes.map(i=>[String(all[i]),value(0,i)??'－',value(1,i)??'－']),['合計',...totals]],'compare-year-table');
    indexes.forEach((i,n)=>{if(value(0,i)===null)t.tBodies[0].rows[n].className='outside';});yearBody.append(t);
   }else{
    const legend=field('div',null,'compare-legend');name.forEach((n,i)=>{const l=field('span',n);l.dataset.slot=i;legend.append(l);});yearBody.append(legend);
    const peak=Math.max(1,...indexes.flatMap(i=>[value(0,i)??0,value(1,i)??0]));
    const chart=field('div',null,'compare-chart '+(media.matches?'horizontal':'vertical'));chart.setAttribute('role','img');chart.setAttribute('aria-label',name.join('と')+'の年別曲数。共通数値軸 0〜'+peak+'曲');
    const axis=field('p','共通数値軸：'+Array.from({length:peak+1},(_,i)=>i).filter(i=>peak<=20||i%Math.ceil(peak/10)===0||i===peak).join(' / ')+'曲','compare-axis');yearBody.append(axis);
    indexes.forEach(i=>{const group=field('div',null,'compare-year');if(value(0,i)===null)group.classList.add('outside');group.append(field('span',String(all[i]),'compare-year-label'));const bars=field('div',null,'compare-bars');name.forEach((n,who)=>{const v=value(who,i),bar=field('div',null,'compare-bar');bar.dataset.slot=who;bar.style.setProperty('--amount',100*(v??0)/peak+'%');bar.append(field('span',v??'－'));bar.title=`${n} ${all[i]}年：${v==null?'期間外':v+'曲'}`;bars.append(bar);});group.append(bars);chart.append(group);});yearBody.append(chart,field('p',name.map((n,i)=>`${n}：${totals[i]}曲`).join(' / ')));
   }
  };renderYear();
  const collaborators=section('共同制作作家の比較');content.append(collaborators);
  const columns=field('div',null,'compare-top-columns');collaborators.append(columns);
  result.creators.forEach((c,who)=>{const col=field('div');col.dataset.slot=who;col.append(field('h3',name[who]+'の共同制作作家 TOP3'));const ol=field('ol',null,'lab-list compare-top3');
   ol.append(...c.top3.map(row=>{const item=collaboratorRow({...row,rank:row.creator_rank,creator_id:row.partner_id,creator_name:names.get(row.partner_id)},ids[who],values.artist_id,c.top3[0]?.work_count);if(row.partner_id===ids[who])item.querySelector('a').append(field('span','本人','self-label'));return item;}));col.append(ol);if(!c.top3.length)col.append(field('p','共同制作実績はありません。'));columns.append(col);});
  collaborators.append(field('h3','共通の共同制作作家'));
  if(!result.common_partner_ids.length)collaborators.append(field('p','共通の共同制作作家はいません。'));
  const partners=field('ul');result.common_partner_ids.forEach(id=>{const item=field('li');item.append(detailLink('creator',id,names.get(id),values.artist_id));result.creators.forEach((c,who)=>{const row=c.collaborations.entries.find(r=>r.partner_id===id);item.append(' / ',collaborationLink(ids[who],id,values.artist_id,`${name[who]}と${row.work_count}曲`));});partners.append(item);});collaborators.append(partners);
  collaborators.append(field('h3',name.join('と')+'の共同制作'));collaborators.append(collaborationLink(...ids,values.artist_id,`${result.collaboration?.work_count??0}曲の共同制作詳細`));
  const works=section('提供楽曲の比較');content.append(works);works.append(field('p','同じ作品（Work）への提供を比較しています。同一音源での共同制作とは異なります。円の面積は曲数に比例しません。','detail-metric-note'));
  const venn=field('div',null,'compare-venn');venn.append(...name.map((n,i)=>{const e=field('span',n,'venn-name');e.dataset.slot=i;return e;}));
  const workList=field('ol',null,'creator-work-list'),count=field('p');
  function showRegion(){
   const source=result.works[region];count.textContent=`${region==='common'?name.join('と')+'の共通':name[region==='first_only'?0:1]+'のみ'}：${source.length}曲`;
   for(const b of venn.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.region===region));
   workList.replaceChildren(...source.map(w=>{const item=field('li');item.append(detailLink('work',w.work_id,w.title,values.artist_id));const original=catalog.works.find(x=>x.work_id===w.work_id);appendWorkMetadata(item,original.first_release_date,readCoverScope(rankings).work_ids.includes(w.work_id));
    result.creators.forEach((c,who)=>{const evidence=c.categories.all.works.find(x=>x.work_id===w.work_id);if(!evidence)return;const songs=original.songs.filter(s=>evidence.song_ids.includes(s.song_id));
     songs.forEach(song=>{const badges=field('div',null,'role-badges');for(const credit of song.credits.filter(x=>x.creator_id===ids[who])){const badge=field('span',`${ALL_ROLE_LABELS[credit.role]??credit.role}：${name[who]}`,'role-badge');badge.dataset.role=credit.role;badges.append(badge);}item.append(field('small',`音源 ${song.song_id}（${song.release_date}）`),badges);});});return item;}));if(!source.length)workList.append(field('li','該当する提供楽曲はありません。'));
  }
  ['first_only','common','second_only'].forEach((key,i)=>{const b=field('button');b.type='button';b.dataset.region=key;b.append(field('span',i===1?'共通':'単独'),field('strong',result.works[key].length));b.setAttribute('aria-label',(i===1?name.join('と')+'の共通':name[i===0?0:1]+'のみ')+` ${result.works[key].length}曲`);b.onclick=()=>{region=key;savePresentation();showRegion();};venn.append(b);});works.append(venn,count,workList);showRegion();
 }
 function savePresentation(){const patch={view,yearCategory,region};values.presentation=patch;options.onChange?.({presentation:JSON.stringify(patch)},{keepPosition:true});}
 async function render(){
  const ticket=++generation;$('collaboration-link').hidden=true;$('compare-content').replaceChildren();$('compare-status').textContent='データを読み込んでいます。';$('compare-retry').hidden=true;
  const id=single(params,'creator_id'),partner=single(params,'partner_id');
  if(!isPublished(values.artist_id)||!isCreatorId(id)||!isCreatorId(partner)||id===partner){$('compare-status').textContent='指定された比較対象を表示できません。';options.onInvalid?.();return;}
  try{
   const [rankings,catalog]=await Promise.all([loadData('rankings',values.artist_id),loadData('songs',values.artist_id)]);if(ticket!==generation||destroyed)return;
   const available=new Set(rankings.categories.all.entries.map(x=>x.creator_id));if(!available.has(id)||!available.has(partner)){$('compare-status').textContent='指定された作家が見つかりません。';options.onInvalid?.();return;}
   syncPeriod(catalog.works,readCoverScope(rankings));artist.value=values.artist_id;$('compare-cover').checked=values.include_cover==='1';
   const result=compareCreators(rankings,catalog,id,partner,values);draw(result,rankings,catalog);$('compare-status').textContent='';options.onRendered?.();
  }catch{if(ticket!==generation||destroyed)return;$('compare-status').textContent=loadError;$('compare-retry').hidden=false;}
 }
 artist.addEventListener('change',()=>{change({artist_id:artist.value});render();},{signal});
 $('compare-cover').addEventListener('change',()=>{change({include_cover:$('compare-cover').checked?'1':null});render();},{signal});
 $('compare-retry').addEventListener('click',()=>location.reload(),{signal});
 const resize=()=>render();media.addEventListener('change',resize);
 onDispose(()=>{destroyed=true;++generation;media.removeEventListener('change',resize);});
 return {render(next,raw=new URLSearchParams(next)){if(destroyed)return Promise.resolve();values={...next};params=new URLSearchParams(raw);try{const p=JSON.parse(next.presentation??'null');if(p){if(['table','graph'].includes(p.view))view=p.view;if(categoryIds.includes(p.yearCategory))yearCategory=p.yearCategory;if(['common','first_only','second_only'].includes(p.region))region=p.region;}}catch{}return render();},destroy:dispose};
}
