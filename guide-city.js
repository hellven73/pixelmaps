/* PixelMaps guided navigation and city discovery. No AI; local GPS processing. */
'use strict';
let guideSession=null,guideLayer=null,cityDiscover=null,cityRequest=0;
const cityCache=new Map();
const discoveryGroups=[
 {key:'sights',label:'Sightseeing',icon:'landmark',tag:'tourism:attraction'},
 {key:'parks',label:'Parks',icon:'park',tag:'leisure:park'},
 {key:'museums',label:'Museums',icon:'landmark',tag:'tourism:museum'},
 {key:'views',label:'Lookouts',icon:'pin',tag:'tourism:viewpoint'},
 {key:'food',label:'Restaurants',icon:'food',tag:'amenity:restaurant'},
 {key:'coffee',label:'Cafés',icon:'coffee',tag:'amenity:cafe'},
 {key:'shopping',label:'Shopping',icon:'shopping',tag:'shop:mall'},
 {key:'stations',label:'Stations',icon:'train',tag:'railway:station'}
];
function isCityPlace(p){return !!p&&['city','town','village','municipality','locality','borough','suburb'].includes(String(p.kind||'').toLowerCase())}
function cityMatches(p,q){if(!isCityPlace(p))return false;const n=String(p.name||'').trim().toLocaleLowerCase(),s=q.trim().toLocaleLowerCase();return n.length>1&&(s===n||s.startsWith(n+',')||s.startsWith(n+' '))}
function cityKey(p){return [p.name,p.lat.toFixed(3),p.lng.toFixed(3)].join('|')}
function cityContent(p){
 let context=cityDiscover;let group=discoveryGroups.find(g=>g.key===context?.group)||discoveryGroups[0];let same=context&&context.key===cityKey(p);
 let results=same?context.results:[];
 return '<div class="city-hero"><span class="city-symbol">'+icon('landmark')+'</span><div><span class="city-kicker">'+esc(p.kind||'City')+'</span><p>'+esc(p.detail||'Explore this area on the map')+'</p></div></div><div class="place-actions city-actions"><button class="primary" data-action="place-directions">'+icon('directions')+' Directions</button><button class="secondary" data-action="save-place" aria-pressed="'+(findSaved(p)>=0)+'">'+icon(findSaved(p)>=0?'check':'bookmark')+(findSaved(p)>=0?' Saved':' Save')+'</button><button class="secondary" data-action="share-place">'+icon('share')+' Share</button></div>'+
 '<div class="city-discovery"><div class="city-section-head"><h2>Explore '+esc(p.name)+'</h2><span>Places to discover</span></div><div class="city-categories" aria-label="Explore categories">'+discoveryGroups.map(g=>'<button data-city-group="'+g.key+'" class="'+(g.key===group.key?'active':'')+'" aria-pressed="'+(g.key===group.key)+'">'+icon(g.icon)+'<span>'+g.label+'</span></button>').join('')+'</div>'+
 '<div class="city-results" id="cityResults" aria-live="polite">'+(!same||context.loading?'<div class="city-loading"><span class="city-spinner"></span> Finding nearby '+esc(group.label.toLowerCase())+'…</div>':context.error?'<div class="city-empty"><strong>Nearby places unavailable</strong><p>The map provider did not respond. Try again.</p>'+btn('Retry','city-retry','secondary')+'</div>':results.length?'<div class="city-results-head"><strong>'+esc(group.label)+' nearby</strong><small>'+results.length+' mapped places</small></div><div class="city-place-list">'+results.map((r,i)=>'<button class="city-place-row" data-city-place="'+i+'"><span class="city-place-icon">'+icon(group.icon)+'</span><span class="city-place-copy"><strong>'+esc(r.name)+'</strong><small>'+esc(r.detail||r.kind||group.label)+'</small><span>'+esc(fmtKm(hav(p,r)))+' from centre</span></span><span class="city-place-arrow">'+icon('right')+'</span></button>').join('')+'</div>':'<div class="city-empty"><strong>No mapped places found</strong><p>Try another category. Map coverage varies by city.</p></div>')+'</div></div>'+
 btn('Explore more categories','plus-city-discover','secondary')+note('Nearby places come from OpenStreetMap search data, ordered by distance from the selected city centre, not by popularity or ratings. Check opening times before visiting.');
}
function startCityDiscovery(p,group='sights',force=false){
 const key=cityKey(p);
 if(cityDiscover?.key===key&&!force&&cityDiscover.group===group&&(cityDiscover.results.length||cityDiscover.loading)) {paintCityPins();return}
 cityDiscover={key,city:{...p},group,results:[],loading:true,error:false};
 const token=++cityRequest;
 render();
 loadCityDiscovery(token,force);
}
function paintCityPins(){
 if(!cityDiscover||activeTool!=='place'||!isCityPlace(selectedPlace)||cityKey(selectedPlace)!==cityDiscover.key)return;
 drawSearchPlaces([cityDiscover.city,...cityDiscover.results],cityDiscover.city);
 if(!map||!cityDiscover.results.length)return;
 const points=[cityDiscover.city,...cityDiscover.results].map(p=>[p.lat,p.lng]),pad=panelPadding(),sz=map.getSize();
 map.fitBounds(L.latLngBounds(points),{maxZoom:14,paddingTopLeft:[Math.min(pad.left,sz.x*.52),Math.min(pad.top,sz.y*.24)],paddingBottomRight:[65,Math.min(pad.bottom,sz.y*.55)],animate:false});
}
async function loadCityDiscovery(token,force=false){
 const ctx=cityDiscover;if(!ctx)return;
 const spec=discoveryGroups.find(g=>g.key===ctx.group)||discoveryGroups[0];
 const cacheKey=ctx.key+'|'+spec.key;
 if(!force&&cityCache.has(cacheKey)){ctx.results=cityCache.get(cacheKey);ctx.loading=false;if(cityIsOpen(ctx)){render();paintCityPins()}return}
 try{
  const wait=Math.max(0,1150-(Date.now()-lastSearch));if(wait)await new Promise(r=>setTimeout(r,wait));
  if(token!==cityRequest||!cityIsOpen(ctx))return;
  lastSearch=Date.now();
  const params=new URLSearchParams({lat:ctx.city.lat,lon:ctx.city.lng,limit:'20',osm_tag:spec.tag});
  const data=await getJSON('https://photon.komoot.io/reverse?'+params);
  if(token!==cityRequest||!cityIsOpen(ctx))return;
  const seen=new Set(),radius=ctx.city.kind==='city'?18000:10000;
  ctx.results=convertPhoton(data,spec.label).filter(p=>p.mappedName&&p.name&&p.name!==spec.label&&p.name!==ctx.city.name&&hav(ctx.city,p)<=radius).sort((a,b)=>hav(ctx.city,a)-hav(ctx.city,b)).filter(p=>{const k=String(p.name).toLowerCase();if(seen.has(k))return false;seen.add(k);return true}).slice(0,16);
  cityCache.set(cacheKey,ctx.results);if(cityCache.size>32)cityCache.delete(cityCache.keys().next().value);
  ctx.loading=false;render();paintCityPins();status(ctx.results.length?ctx.results.length+' nearby places found':'No mapped places found');
 }catch(e){if(token===cityRequest&&cityIsOpen(ctx)){ctx.loading=false;ctx.error=true;render();status('Nearby discovery unavailable')}}
}
function cityIsOpen(ctx){return !!ctx&&cityDiscover===ctx&&activeTool==='place'&&isCityPlace(selectedPlace)&&cityKey(selectedPlace)===ctx.key}
function selectCityGroup(group){if(!cityIsOpen(cityDiscover)||!discoveryGroups.some(x=>x.key===group))return;startCityDiscovery(cityDiscover.city,group)}
function openCityDiscoveryPlace(i){const p=cityDiscover?.results[i];if(p){openPlace(p);$('panelTitle').focus({preventScroll:true})}}
function returnFromPlace(){
 if(activeTool==='place'&&cityDiscover&&selectedPlace&&!isCityPlace(selectedPlace)){let p=cityDiscover.city;openPlace(p,false);return}
 activate('explore')
}

/* Route navigation: distance along a route is matched locally to foreground GPS fixes.
   No location is sent to a navigation server or stored as a GPS history. */
function guideHasSteps(r){return !!r&&(r.legs||[]).some(l=>l.steps?.length)}
function guideHasLocations(r){return guideHasSteps(r)&&(r.legs||[]).flatMap(l=>l.steps||[]).every(s=>valid(s.point))}
function guideSpeechAvailable(){return typeof window.speechSynthesis!=='undefined'&&typeof SpeechSynthesisUtterance!=='undefined'}
function navSpeak(text,force=false){
 const g=guideSession;if(!g||(!g.voice&&!force)||!text)return false;
 return playNavigationVoice(String(text),message=>{if(guideSession!==g)return;if(message!=='Ready'&&message!=='Speaking…'){g.voiceError=true;const e=$('guideVoiceStatus');if(e)e.textContent=message}else{g.voiceError=false;const e=$('guideVoiceStatus');if(e)e.textContent=''}});
}
function flattenGuide(r){
 let measured=0,steps=[];
 for(let li=0;li<(r.legs||[]).length;li++)for(let s of r.legs[li].steps||[]){
  const distance=Math.max(0,Number(s.distance)||0);
  steps.push({...s,leg:li,distance,start:measured});measured+=distance;
 }
 return{steps,total:measured||r.distance||0}
}
function makeGuidePath(r){
 let ps=(r.coords||[]).map(([lat,lng])=>({lat,lng})).filter(valid),cum=[0];
 for(let i=1;i<ps.length;i++)cum.push(cum[i-1]+hav(ps[i-1],ps[i]));
 return{ps,cum,total:cum.at(-1)||0}
}
function guideProjection(p,path,min,max){
 let best=null;const {ps,cum}=path;
 const lonScale=111195*Math.cos(deg(p.lat)),latScale=111195;
 for(let i=1;i<ps.length;i++){
  if(cum[i]<min||cum[i-1]>max)continue;
  let a=ps[i-1],b=ps[i],ax=(a.lng-p.lng)*lonScale,ay=(a.lat-p.lat)*latScale,bx=(b.lng-p.lng)*lonScale,by=(b.lat-p.lat)*latScale,dx=bx-ax,dy=by-ay,len=cum[i]-cum[i-1];
  if(len<.01)continue;
  let lo=clamp((min-cum[i-1])/len,0,1),hi=clamp((max-cum[i-1])/len,0,1);
  let t=clamp(-(ax*dx+ay*dy)/Math.max(1e-9,dx*dx+dy*dy),lo,hi);
  let distance=Math.hypot(ax+t*dx,ay+t*dy),along=cum[i-1]+t*len;
  if(!best||distance<best.distance-0.5||(Math.abs(distance-best.distance)<.5&&along<best.along))best={distance,along}
 }
 return best
}
function navSentence(s){let text=naturalInstruction(s);return text+(s.type!=='arrive'&&s.distance>=5?'. Continue for '+spokenDistance(s.distance):'')+'.'}
function spokenDistance(m){return m<995?Math.max(5,Math.round(m/10)*10)+' metres':(Math.round(m/100)/10===1?'one kilometre':(Math.round(m/100)/10)+' kilometres')}
function guidePoint(g,index){
 let s=g.steps[index];if(s&&valid(s.point))return s.point;
 if(!g.path.ps.length)return null;
 const d=(s?.start||0)*g.path.total/Math.max(1,g.total);
 let i=g.path.cum.findIndex(x=>x>=d);return g.path.ps[Math.max(0,i<0?g.path.ps.length-1:i)]
}
function guideContent(){
 const g=guideSession;if(!g)return empty('No guidance in progress','Calculate a route, then select Start navigation.')+btn('Open directions','nav-studio','primary');
 const s=g.steps[g.index],preview=g.mode==='preview',finished=g.finished;
 let label=finished?'Destination reached':preview?'Step '+(g.index+1)+' of '+g.steps.length:g.gpsState;
 let distance=finished?'':preview?(s?.type==='arrive'?'Arrival':fmtKm(s?.distance||0)):(g.progress!==null?fmtKm(Math.max(0,(s?.start||0)-g.progress)):'Waiting for GPS');
 let title=finished?'You have arrived':stepText(s||{type:'continue'});
 return '<div class="guide-status-line"><span class="guide-status-dot '+(g.offRoute?'warning':'')+'"></span><span id="guideState" role="status">'+esc(label)+'</span><span class="guide-mode">'+ (preview?'Preview':'GPS')+'</span><button class="guide-end-inline" data-action="guide-stop" aria-label="End navigation">'+icon('close')+' End</button></div>'+
 '<div class="guide-maneuver '+(g.offRoute?'guide-warning':'')+'"><span class="guide-arrow" aria-hidden="true">'+esc(finished?'✓':maneuverGlyph(s||{}))+'</span><div class="guide-maneuver-text"><span id="guideDistance">'+esc(distance)+'</span><strong id="guideInstruction">'+esc(title)+'</strong></div></div>'+
 (g.offRoute?'<div class="guide-alert" role="alert">You may be off the planned route. Stop somewhere safe, check the map and recalculate directions if needed.</div>':'')+
 '<div class="guide-trip"><div><small>Remaining</small><strong id="guideRemaining">'+esc(fmtKm(Math.max(0,g.total-(preview?(s?.start||0):g.progress||0))))+'</strong></div><div><small>Est. time remaining</small><strong id="guideTime">'+esc(fmtTime(g.route.duration*Math.max(0,1-(preview?(s?.start||0):g.progress||0)/Math.max(1,g.total))))+'</strong></div></div>'+
 '<div class="guide-actions"><button class="secondary" data-action="guide-voice" aria-pressed="'+g.voice+'" '+(!guideSpeechAvailable()?'disabled':'')+'>'+icon(g.voice?'volume':'mute')+' '+(g.voice?'Voice on':'Voice off')+'</button>'+btn(icon('replay')+' Repeat','guide-repeat','secondary',!guideSpeechAvailable()||finished)+'</div><button class="secondary guide-voice-settings" data-action="guide-settings">'+icon('sliders')+' Navigation voice</button><div id="guideVoiceStatus" role="status" class="voice-status">'+(g.voiceError?'Voice unavailable — try another voice in settings.':'')+'</div>'+
 (preview?'<div class="guide-actions">'+btn('← Previous','guide-prev','secondary',g.index<=0)+btn(g.index>=g.steps.length-1?'Finish preview':'Next step →','guide-next','primary')+'</div>':
 '<div class="guide-actions">'+btn(icon('locate')+' '+(g.follow?'Following':'Follow map'),'guide-follow','secondary',finished)+btn(g.paused?'Resume GPS':'Pause GPS','guide-pause','secondary',finished)+'</div>')+
 
 '<details class="advanced-details"><summary>All route steps</summary><div class="guide-all-steps">'+g.steps.map((x,i)=>'<button data-guide-step="'+i+'" class="guide-step-row '+(g.index===i?'active':'')+'" '+(preview?'':'disabled')+'><span>'+esc(maneuverGlyph(x))+'</span><span><strong>'+esc(stepText(x))+'</strong><small>'+esc(fmtKm(x.distance))+'</small></span></button>').join('')+'</div></details>'+
 note(preview?'Preview the route with spoken instructions before travelling. No GPS required.':'Keep this page open. GPS and travel estimates may be inaccurate; observe signs, closures and conditions. Stop somewhere safe before using controls. This is not certified automotive navigation.');
}
function updateGuideStatus(message){const g=guideSession;if(!g)return;g.gpsState=message;const el=$('guideState');if(el&&el.textContent!==message)el.textContent=message;if($('statusText').textContent!==message)status(message)}
function guideUpdate(){if(activeTool==='guide')render()}
function openGuideDialog(){
 const r=selectedRoute();if(!r)return toast('Calculate directions first');
 if(!guideHasSteps(r)){toast('Recalculate this route to load turn-by-turn steps');return}
 const live=guideHasLocations(r)&&navigator.geolocation;
 showDialog('Start navigation','<div class="guide-start-options"><button class="guide-start-option" id="guidePreview"><span class="guide-start-icon">'+icon('play')+'</span><span><strong>Preview with voice</strong><small>Go through every step without GPS.</small></span>'+icon('right')+'</button><button class="guide-start-option" id="guideLive" '+(!live?'disabled':'')+'><span class="guide-start-icon">'+icon('locate')+'</span><span><strong>Live GPS guidance</strong><small>'+(!live?'Recalculate your route for live guidance.':'Follow your position and hear upcoming turns.')+'</small></span>'+icon('right')+'</button></div><p>Live guidance requests location permission only when you start it. The browser matches your position to the existing route locally. Map tiles may be requested for your displayed area. GPS stops when you leave navigation.</p><p>Voice uses your browser’s speech service. Availability and supported voices vary by device.</p>');
 $('guidePreview').onclick=()=>{$('dialog').close();startGuide('preview',r)};
 $('guideLive').onclick=()=>{$('dialog').close();startGuide('live',r)};
}
function startGuide(mode,r){
 if(!guideHasSteps(r))return toast('Recalculate directions first');
 if(mode==='live'&&(!guideHasLocations(r)||!navigator.geolocation))return toast('Recalculate directions first to enable GPS guidance');
 if(recording)return toast('Stop journey recording before starting navigation');
 stopGuide();stopCinema();
 const data=flattenGuide(r),path=makeGuidePath(r);
 guideSession={mode,route:r,steps:data.steps,total:data.total,path,index:0,progress:null,voice:store.guideVoice!==false,voiceError:false,follow:true,watch:null,paused:false,finished:false,gpsState:'Waiting for GPS',offRoute:false,farCount:0,nearCount:0,lastFix:0,announced:new Set(),pos:null};
 if(map){guideLayer=L.layerGroup().addTo(map);drawSearchPlaces([])}
 activate('guide');if(isMobile())setSheet('half');
 if(mode==='preview'){paintGuidePreview();navSpeak(navSentence(guideSession.steps[0]));status('Route preview')}else{navSpeak('Navigation started. Waiting for location.');startGuideWatch()}
 $('panelTitle').focus({preventScroll:true});
}
function paintGuidePreview(){const g=guideSession;if(!g||!map||!guideLayer)return;guideLayer.clearLayers();const p=guidePoint(g,g.index);if(!p)return;L.marker(p,{icon:mapIcon(String(g.index+1),'selected-place'),title:stepText(g.steps[g.index])}).addTo(guideLayer);focusPlace(p,17)}
function guideSelectStep(i){let g=guideSession;if(!g||g.mode!=='preview')return;g.index=clamp(i,0,g.steps.length-1);g.finished=false;paintGuidePreview();guideUpdate();navSpeak(navSentence(g.steps[g.index]));status('Step '+(g.index+1)+' of '+g.steps.length)}
function startGuideWatch(){
 const g=guideSession;if(!g||g.mode!=='live'||g.finished||g.watch!==null)return;
 g.paused=false;g.gpsState='Waiting for GPS';guideUpdate();
 g.watch=navigator.geolocation.watchPosition(pos=>{if(guideSession!==g||g.paused||g.finished)return;guideFix(pos)},err=>{if(guideSession!==g)return;if(err.code===1){pauseGuideWatch();g.gpsState='Location permission denied';guideUpdate();toast('Location permission denied. You can still preview the route.')}else{updateGuideStatus('Location signal unavailable. Check your surroundings.')}},{enableHighAccuracy:true,maximumAge:4000,timeout:15000});
}
function pauseGuideWatch(){let g=guideSession;if(!g)return;if(g.watch!==null){navigator.geolocation?.clearWatch(g.watch);g.watch=null}g.paused=true;cancelNavigationVoice()}
function guideFix(pos){
 const g=guideSession,p={lat:pos.coords.latitude,lng:pos.coords.longitude},accuracy=Number(pos.coords.accuracy)||999;
 if(!g||g.finished||!valid(p))return;
 g.pos=p;
 if(map&&guideLayer){guideLayer.clearLayers();L.circle(p,{radius:accuracy,color:'#347bd1',weight:2,fillOpacity:.1}).addTo(guideLayer);L.circleMarker(p,{radius:9,color:'white',weight:3,fillColor:'#2869d8',fillOpacity:1}).addTo(guideLayer);if(g.follow)focusPlace(p,Math.max(16,map.getZoom()))}
 if(accuracy>55){updateGuideStatus('Weak GPS accuracy — waiting for a better fix');return}
 const scale=g.path.total/Math.max(1,g.total);
 const dt=g.lastFix?clamp((pos.timestamp-g.lastFix)/1000,1,30):1;g.lastFix=pos.timestamp;
 const before=g.progress===null?0:g.progress,minimum=g.progress===null?0:Math.max(0,(before-45)*scale),maximum=Math.min(g.path.total,(g.progress===null?Math.max(250,Math.min(600,g.total*.1)):before+Math.max(110,Math.min(600,dt*40)))*scale);
 const match=guideProjection(p,g.path,minimum,maximum),limit=Math.max(30,accuracy*1.4);
 if(!match||match.distance>limit){
  g.farCount++;g.nearCount=0;if(g.farCount>=2&&!g.offRoute){g.offRoute=true;navSpeak('You may be off the planned route. Check the map when safe.');guideUpdate()}
  updateGuideStatus('Finding your route');return
 }
 g.farCount=0;g.nearCount++;
 if(g.offRoute&&g.nearCount>=2){g.offRoute=false;guideUpdate()}
 const progress=clamp(match.along/Math.max(.001,scale),0,g.total);
 g.progress=Math.max(g.progress??0,progress);
 const final=g.steps.at(-1),isFinal=final&&valid(final.point)&&hav(p,final.point)<=Math.max(24,accuracy)&&g.progress>=g.total-30;
 if(isFinal&&g.nearCount>=2){g.finished=true;pauseGuideWatch();g.gpsState='Destination reached';g.index=g.steps.length-1;g.progress=g.total;guideUpdate();navSpeak('You have arrived at your destination.');return}
 let next=g.steps.findIndex((s,i)=>i>0&&s.start>g.progress+Math.max(7,accuracy*.3));
 if(next<0)next=g.steps.length-1;
 const old=g.index;g.index=next;const s=g.steps[next],remaining=Math.max(0,s.start-g.progress);g.gpsState='On route';
 if(old!==next&&!g.announced.has('step-'+next)){g.announced.add('step-'+next);navSpeak((remaining<30?'':('In '+spokenDistance(remaining)+', '))+naturalInstruction(s)+'.')}
 else if(remaining<=Math.max(18,Math.min(60,(Number(pos.coords.speed)||1)*8))&&!g.announced.has('near-'+next)){g.announced.add('near-'+next);navSpeak(naturalInstruction(s)+'.')}
 if(old!==next)guideUpdate();
 else{const d=$('guideDistance'),r=$('guideRemaining'),t=$('guideTime');if(d)d.textContent=fmtKm(remaining);if(r)r.textContent=fmtKm(g.total-g.progress);if(t)t.textContent=fmtTime(g.route.duration*(1-g.progress/Math.max(1,g.total)));updateGuideStatus(g.gpsState)}
}
function stopGuide(){
 const g=guideSession;if(!g)return;
 if(g.watch!==null)navigator.geolocation?.clearWatch(g.watch);
 cancelNavigationVoice();
 if(map&&guideLayer){guideLayer.clearLayers();map.removeLayer(guideLayer)}
 guideLayer=null;guideSession=null;
}
function guideAction(a){
 let g=guideSession;
 if(a==='guide-open'){openGuideDialog();return true}
 if(!g||!a.startsWith('guide-'))return false;
 switch(a){
 case 'guide-voice':g.voice=!g.voice;store.guideVoice=g.voice;if(!g.voice)cancelNavigationVoice();else navSpeak(navSentence(g.steps[g.index]));guideUpdate();break;
 case 'guide-settings':openVoiceSettings();break;
 case 'guide-repeat':{const s=g.steps[g.index],remaining=Math.max(0,s.start-(g.progress||0));navSpeak(g.mode==='live'?(remaining>=30?'In '+spokenDistance(remaining)+', ':'')+naturalInstruction(s)+'.':navSentence(s),true);break}
 case 'guide-prev':guideSelectStep(g.index-1);break;
 case 'guide-next':if(g.index>=g.steps.length-1){stopGuide();activate('studio');toast('Route preview complete')}else guideSelectStep(g.index+1);break;
 case 'guide-follow':g.follow=!g.follow;if(g.follow&&g.pos)focusPlace(g.pos,Math.max(16,map?.getZoom()||16));guideUpdate();break;
 case 'guide-pause':if(g.paused)startGuideWatch();else{pauseGuideWatch();g.gpsState='GPS paused';guideUpdate()}break;
 case 'guide-stop':stopGuide();activate('studio');toast('Navigation ended');break;
 default:return false;
 }
 return true;
}
