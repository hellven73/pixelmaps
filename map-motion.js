/* Input and movement controller. Map gestures remain owned by Leaflet. */
(()=>{
 const root=document.documentElement,main=document.querySelector('main'),panel=$('panel'),content=$('panelContent'),handle=$('sheetHandle'),grip=$('desktopResize'),rail=$('toolRail'),strip=$('categoryStrip');
 const mobile=()=>matchMedia('(max-width:760px)').matches;
 const reduced=()=>document.body.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion:reduce)').matches;
 const bounded=(n,min,max)=>Math.min(max,Math.max(min,n));
 const states=['peek','half','full'];
 let viewportFrame=0,focusFrame=0,drag=null,resize=null,stripDrag=null,stripInertia=0,swipe=null,ignoreClickUntil=0,lastTool=activeTool;
 let mapTimer=0,lastHeight=0,lastWidth=0;
 const cssNum=(el,name,fallback)=>parseFloat(getComputedStyle(el).getPropertyValue(name))||fallback;
 function viewport(){
  const vv=window.visualViewport;
  // Pinch zoom must not resize the application layout.
  const height=Math.round(vv&&Math.abs(vv.scale-1)<.05?Math.min(window.innerHeight,vv.height):window.innerHeight);
  if(height!==lastHeight){root.style.setProperty('--app-h',Math.max(1,height)+'px');lastHeight=height}
  if(!mobile()&&main.clientWidth!==lastWidth){
   lastWidth=main.clientWidth;
   if(main.style.getPropertyValue('--sidebar-width'))setWidth(parseFloat(main.style.getPropertyValue('--sidebar-width')));
  }
  sync();
  clearTimeout(mapTimer);mapTimer=setTimeout(()=>map?.invalidateSize({pan:false}),60);
 }
 function requestViewport(){cancelAnimationFrame(viewportFrame);viewportFrame=requestAnimationFrame(viewport)}
 function editable(el){return el?.matches('textarea,input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit]):not([type=hidden]):not([readonly])')}
 function sync(){
  const phone=mobile(),focus=document.activeElement;
  const searching=phone&&(focus===$('placeSearch')||focus===$('searchDone')||!!focus?.closest('#searchResults'));
  const wasRoute=main.classList.contains('editing-route');
  const routeEdit=phone&&!!(focus?.matches('[data-route-input]')||focus?.closest('#routeSuggestions')||(wasRoute&&(focus===$('panelDone')||focus?.closest('.route-field,.route-field-actions'))));
  const panelEdit=phone&&!routeEdit&&(content.contains(focus)&&editable(focus)||(main.classList.contains('editing-panel')&&focus===$('panelDone')));
  const edit=searching||routeEdit||panelEdit;
  main.classList.toggle('editing-search',searching);main.classList.toggle('editing-route',routeEdit);main.classList.toggle('editing-panel',panelEdit);
  document.body.classList.toggle('mobile-editing',edit);
  if(routeEdit){content.querySelectorAll('.route-field').forEach(row=>row.classList.toggle('editing-stop',Number(row.querySelector('[data-route-input]')?.dataset.routeInput)===routeTarget));if(!wasRoute)content.scrollTop=0}
  const collapsed=main.classList.contains('collapsed'),peek=phone&&main.dataset.sheet==='peek'&&!routeEdit&&!panelEdit&&!drag;
  panel.inert=collapsed&&!drag||searching;
  content.inert=peek;
  rail.inert=edit;$('settingsBtn').inert=edit;
  // If a focused control has just become hidden, put focus on its visible handle.
  if(peek&&content.contains(focus)&&!focus?.matches('[data-route-input]'))handle.focus({preventScroll:true});
  grip.tabIndex=phone||collapsed?-1:0;
  $('panelCollapse').setAttribute('aria-expanded',String(!collapsed&&!peek));
  if(!phone){grip.setAttribute('aria-valuenow',String(Math.round(panel.getBoundingClientRect().width)));grip.setAttribute('aria-valuemax',String(maxWidth()))}
 }
 function focusChanged(){
  cancelAnimationFrame(focusFrame);
  focusFrame=requestAnimationFrame(()=>{
   sync();requestViewport();
   const el=document.activeElement;
   if(mobile()&&content.contains(el)&&editable(el)){
    const rect=el.getBoundingClientRect(),visible=content.getBoundingClientRect();
    if(rect.top<visible.top||rect.bottom>visible.bottom)el.scrollIntoView({block:'nearest',behavior:'instant'});
   }
  })
 }
 function available(){
  // Resolve the same dimensions the stylesheet uses, without relying on raw calc() strings.
  const nav=cssNum(root,'--nav-h',64),safe=Math.max(0,$('toolRail').getBoundingClientRect().height-nav);
  const h=Math.max(0,main.clientHeight-nav-safe),short=window.innerHeight<=500;
  const peek=Math.min(h,short?67:78),full=Math.max(peek,h-64),half=bounded(short?Math.max(120,Math.min(h*.55,h-66)):Math.max(212,h*.44),peek,full);
  return {peek,half,full};
 }
 function step(direction){
  if(main.classList.contains('collapsed')){setSheet('peek');return}
  const i=states.indexOf(main.dataset.sheet),next=i+direction;
  if(next<0)togglePanel();else setSheet(states[Math.min(2,next)]);
 }
 function cycle(){const i=states.indexOf(main.dataset.sheet);setSheet(states[(i+1)%3])}
 function beginSheet(e){
  if(!mobile()||!e.isPrimary||e.button!==0||e.target.closest('button:not(#sheetHandle),a,input,select')||main.classList.contains('editing-route')||main.classList.contains('editing-panel'))return;
  const source=e.currentTarget;
  const h=panel.getBoundingClientRect().height;
  drag={id:e.pointerId,source,y:e.clientY,h,lastY:e.clientY,lastAt:performance.now(),v:0,moved:false,old:main.dataset.sheet,height:h};
  source.setPointerCapture(e.pointerId);
 }
 function moveSheet(e){
  if(!drag||e.pointerId!==drag.id)return;
  const d=drag,dy=e.clientY-d.y,now=performance.now();
  if(!d.moved&&Math.abs(dy)<5)return;
  if(!d.moved){d.moved=true;main.classList.add('sheet-dragging');content.inert=false}
  const limits=available(),raw=d.h-dy;
  d.height=raw>limits.full?limits.full+(raw-limits.full)*.18:Math.max(0,raw);
  d.v=.66*d.v+.34*(d.lastY-e.clientY)/Math.max(8,now-d.lastAt);
  d.lastY=e.clientY;d.lastAt=now;
  main.style.setProperty('--drag-height',Math.round(Math.min(main.clientHeight,d.height))+'px');
  e.preventDefault();
 }
 function finishSheet(e,cancel=false){
  if(!drag||e.pointerId!==drag.id)return;
  const d=drag;drag=null;
  if(!d.moved){if(!cancel&&d.source!==handle&&main.dataset.sheet==='peek')setSheet('half');return}
  ignoreClickUntil=performance.now()+350;
  const limits=available(),velocity=performance.now()-d.lastAt>110?0:d.v,delta=d.h-d.height;
  const projected=d.height+bounded(velocity*155,-150,150);
  let target=d.old;
  if(!cancel){
   const options=[['closed',0],...states.map(s=>[s,limits[s]])];
   target=options.reduce((best,next)=>Math.abs(next[1]-projected)<Math.abs(best[1]-projected)?next:best)[0];
   // A deliberate short flick advances one stop even when the panel hasn't travelled far.
   if(target===d.old&&Math.abs(delta)>22&&Math.abs(velocity)>.23){
    const i=states.indexOf(d.old)+(velocity>0?1:-1);target=i<0?'closed':states[Math.min(2,i)]
   }
  }
  // Commit current dragged height before allowing a transition to the snap position.
  panel.getBoundingClientRect();
  main.classList.remove('sheet-dragging');
  main.style.removeProperty('--drag-height');
  if(target==='closed'){main.dataset.sheet='peek';togglePanel()}else setSheet(target);
  sync();
 }
 for(const el of [handle,panel.querySelector('.panel-head')]){
  el.addEventListener('pointerdown',beginSheet);el.addEventListener('pointermove',moveSheet);
  el.addEventListener('pointerup',e=>finishSheet(e));el.addEventListener('pointercancel',e=>finishSheet(e,true));el.addEventListener('lostpointercapture',e=>finishSheet(e,true));
 }
 handle.addEventListener('click',e=>{if(performance.now()<ignoreClickUntil){e.preventDefault();return}cycle()});
 handle.addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();step(e.key==='ArrowUp'?1:-1)}else if(e.key==='Home'||e.key==='End'){e.preventDefault();setSheet(e.key==='Home'?'peek':'full')}});
 const maxWidth=()=>Math.max(280,Math.min(520,main.clientWidth-235));
 function setWidth(value){
  const width=bounded(value,280,maxWidth());
  main.style.setProperty('--sidebar-width',Math.round(width)+'px');grip.setAttribute('aria-valuenow',String(Math.round(width)));grip.setAttribute('aria-valuemax',String(maxWidth()));return width;
 }
 grip.addEventListener('pointerdown',e=>{
  if(mobile()||e.button!==0||!e.isPrimary)return;
  resize={id:e.pointerId,x:e.clientX,width:panel.getBoundingClientRect().width,current:panel.getBoundingClientRect().width};
  main.classList.add('resizing');grip.setPointerCapture(e.pointerId);e.preventDefault();
 });
 grip.addEventListener('pointermove',e=>{
  if(!resize||resize.id!==e.pointerId)return;
  resize.current=resize.width+e.clientX-resize.x;setWidth(resize.current);
 });
 function endResize(e,cancel=false){
  if(!resize||resize.id!==e.pointerId)return;
  const d=resize;resize=null;main.classList.remove('resizing');
  if(cancel)setWidth(d.width);else if(d.current<210)togglePanel();
  requestViewport();
 }
 grip.addEventListener('pointerup',e=>endResize(e));grip.addEventListener('pointercancel',e=>endResize(e,true));grip.addEventListener('lostpointercapture',e=>endResize(e,true));
 grip.addEventListener('dblclick',()=>{main.style.removeProperty('--sidebar-width');requestViewport()});
 grip.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight','Home','End','Enter'].includes(e.key))return;
  e.preventDefault();const w=panel.getBoundingClientRect().width;
  if(e.key==='Enter'){togglePanel();return}
  setWidth(e.key==='Home'?280:e.key==='End'?maxWidth():w+(e.key==='ArrowLeft'?-20:20));requestViewport()
 });
 // Native touch scrolling for chips; mouse drag and momentum for desktop.
 strip.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='mouse'||e.button!==0||strip.scrollWidth<=strip.clientWidth+2)return;
  cancelAnimationFrame(stripInertia);
  stripDrag={id:e.pointerId,x:e.clientX,start:strip.scrollLeft,lastX:e.clientX,lastAt:performance.now(),velocity:0,moved:false};
 });
 strip.addEventListener('pointermove',e=>{
  const d=stripDrag;if(!d||e.pointerId!==d.id)return;
  if(!d.moved&&Math.abs(e.clientX-d.x)<7)return;
  if(!d.moved){d.moved=true;strip.setPointerCapture(e.pointerId);strip.classList.add('is-grabbing')}
  const now=performance.now();d.velocity=.65*d.velocity+.35*(d.lastX-e.clientX)/Math.max(8,now-d.lastAt);d.lastAt=now;d.lastX=e.clientX;
  strip.scrollLeft=d.start-(e.clientX-d.x);e.preventDefault()
 });
 function endStrip(e,cancel=false){
  const d=stripDrag;if(!d||e.pointerId!==d.id)return;stripDrag=null;strip.classList.remove('is-grabbing');
  if(!d.moved)return;
  ignoreClickUntil=performance.now()+280;
  if(cancel||reduced()||performance.now()-d.lastAt>100)return;
  let v=bounded(d.velocity,-2.5,2.5),at=performance.now();
  const tick=now=>{const dt=Math.min(35,now-at);at=now;v*=Math.pow(.91,dt/16);const before=strip.scrollLeft;strip.scrollLeft+=v*dt;if(Math.abs(v)>.05&&Math.abs(strip.scrollLeft-before)>.1)stripInertia=requestAnimationFrame(tick)};
  stripInertia=requestAnimationFrame(tick)
 }
 strip.addEventListener('pointerup',e=>endStrip(e));strip.addEventListener('pointercancel',e=>endStrip(e,true));strip.addEventListener('pointerleave',e=>{if(stripDrag&&!stripDrag.moved)endStrip(e,true)});strip.addEventListener('lostpointercapture',e=>endStrip(e,true));
 strip.addEventListener('click',e=>{if(performance.now()<ignoreClickUntil){e.preventDefault();e.stopImmediatePropagation()}},true);
 strip.addEventListener('wheel',e=>{cancelAnimationFrame(stripInertia);if(!mobile()&&Math.abs(e.deltaY)>Math.abs(e.deltaX)&&strip.scrollWidth>strip.clientWidth){strip.scrollLeft+=e.deltaY*(e.deltaMode===1?16:1);e.preventDefault()}},{passive:false});
 // Horizontal flicks over the tab rail switch tabs, never intercept map panning.
 rail.style.touchAction='pan-y';
 rail.addEventListener('pointerdown',e=>{if(mobile()&&e.pointerType!=='mouse'&&e.isPrimary)swipe={id:e.pointerId,x:e.clientX,y:e.clientY}});
 rail.addEventListener('pointermove',e=>{if(swipe&&swipe.id===e.pointerId&&Math.abs(e.clientX-swipe.x)>20&&Math.abs(e.clientX-swipe.x)>Math.abs(e.clientY-swipe.y)*1.4)rail.setPointerCapture(e.pointerId)});
 rail.addEventListener('pointerup',e=>{
  if(!swipe||swipe.id!==e.pointerId)return;
  const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;swipe=null;
  if(Math.abs(dx)<48||Math.abs(dx)<Math.abs(dy)*1.4)return;
  const buttons=[...rail.querySelectorAll('[data-tool]')],i=Math.max(0,buttons.findIndex(b=>b.classList.contains('active'))),next=buttons[bounded(i+(dx<0?1:-1),0,buttons.length-1)];
  if(next){ignoreClickUntil=performance.now()+350;activate(next.dataset.tool)}
 });
 rail.addEventListener('pointercancel',()=>{swipe=null});
 rail.addEventListener('click',e=>{if(performance.now()<ignoreClickUntil){e.preventDefault();e.stopImmediatePropagation()}},true);
 document.addEventListener('focusin',focusChanged);document.addEventListener('focusout',focusChanged);
 window.addEventListener('resize',requestViewport);window.visualViewport?.addEventListener('resize',requestViewport);
 const resizeObserver=new ResizeObserver(requestViewport);resizeObserver.observe($('shell'));
 $('searchDone').addEventListener('click',()=>{$('placeSearch').blur();$('searchResults').hidden=true;activeSearch=null;$('searchDone').blur();sync()});
 $('panelDone').addEventListener('click',()=>{document.activeElement?.blur();$('panelDone').blur();if($('routeSuggestions'))$('routeSuggestions').hidden=true;setSheet('half');$('panelTitle').focus({preventScroll:true});sync()});
 // Animate actual panel navigation, not every provider update or GPS refresh.
 const observer=new MutationObserver(()=>{if(lastTool!==activeTool){lastTool=activeTool;if(!reduced()){content.classList.remove('section-enter');void content.offsetWidth;content.classList.add('section-enter')}}sync()});
 observer.observe(content,{childList:true});
 content.addEventListener('animationend',e=>{if(e.target===content)content.classList.remove('section-enter')});
 window.PixelMotion={sync,available};
 if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('./sw.js').catch(()=>{});
 viewport();
})();
