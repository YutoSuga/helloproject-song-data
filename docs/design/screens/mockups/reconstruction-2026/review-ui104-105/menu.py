exec(open('review-ui104-105/browser.py').read().split("if __name__")[0])
go(320,'home')
out={}
for a in ['nav:home','nav:ranking','feature:analysis:1','feature:analysis:0','nav:search','nav:more']:
 if L('#authors').is_visible(): click('#authors header button')
 action(a)
 assert L('.mobile [aria-current="page"]').get_attribute('data-action')==a
 if a=='feature:analysis:1':
  assert L('#authors').is_visible()
  click('#authors header button')
  assert not L('#feature-tabs').is_visible()
  action('pick-authors')
  assert L('#authors').is_visible()
 if L('#authors').is_visible(): click('#authors header button')
out['tabs']=L('.mobile a').evaluate_all("""es=>es.map(e=>{let r=e.getBoundingClientRect(),s=e.querySelector('span'),t=s.getBoundingClientRect();return {label:s.textContent,x:r.x,width:r.width,height:r.height,textWidth:t.width,fits:t.width<=r.width}})""")
assert all(t['fits'] and t['height']>=44 for t in out['tabs'])
shot('six-tabs-320')
for w in [390,1440]:
 go(w,'ranking')
 click('#list a')
 h=L('#body section h2').evaluate_all("""es=>es.map(e=>{let s=getComputedStyle(e);return {label:e.textContent,size:s.fontSize,weight:s.fontWeight,color:s.color,border:s.borderBottomWidth,padding:s.paddingBottom,margin:s.marginBlock}})""")
 out[str(w)]=h
 assert len({(x['size'],x['weight'],x['color'],x['margin']) for x in h})==1
 assert all(x['border']=='0px' for x in h)
 shot('creator-'+str(w))
 if w==390:
  click('#body summary')
  click('#body summary')
  L('#detail-yearly .yearly-controls button').nth(1).click()
  L('#detail-yearly .yearly-controls button').first.click()
json.dump(out,open('review-ui104-105/menu.json','w'),ensure_ascii=False,indent=2)
assert not errors
