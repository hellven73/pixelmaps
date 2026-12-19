/* Scheduled transit / route preferences. All journeys come from real routing providers. */
'use strict';
const TRANSIT_PROVIDER_ENABLED=true;
let transitError='';
const transitModes={WALK:'Walk',FOOT:'Walk',BUS:'Bus',COACH:'Coach',TRAM:'Light rail',RAIL:'Train',REGIONAL_RAIL:'Train',HIGH_SPEED_RAIL:'Train',LONG_DISTANCE_RAIL:'Train',HIGHSPEED_RAIL:'Train',LONG_DISTANCE:'Train',REGIONAL:'Train',REGIONAL_FAST:'Train',SUBURBAN:'Train',METRO:'Metro',SUBWAY:'Metro',FERRY:'Ferry',SHIP:'Ferry',CABLE_CAR:'Cable car',FUNICULAR:'Funicular',AIRPLANE:'Flight',TRANSFER:'Walk'};
const transitIsWalk=mode=>['WALK','FOOT','TRANSFER'].includes(mode);
function transitLegColor(mode){return transitIsWalk(mode)?'#4f5e78':mode==='BUS'||mode==='COACH'?'#176bb5':mode==='FERRY'||mode==='SHIP'?'#087c92':mode==='TRAM'?'#b54615':mode==='SUBWAY'||mode==='METRO'?'#087a68':'#632ed9'}
function transitLabel(mode){return transitModes[mode]||String(mode||'Transit').replaceAll('_',' ').toLowerCase().replace(/^./,v=>v.toUpperCase())}
function transitModeIcon(mode){return transitIsWalk(mode)?'walk':mode==='FERRY'||mode==='SHIP'?'water':'train'}
function transitClock(value){const d=new Date(value);return Number.isFinite(+d)?d.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'}):'—'}
function transitDate(value){const d=new Date(value);return Number.isFinite(+d)?d.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'}):''}
function localDateTime(date=new Date()){return new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,16)}
function roadPreferences(){if(w.profile!=='car')return '';return '<label class="toll-option"><span class="toll-icon">'+icon('car')+'</span><span><strong>Avoid tolls</strong><small>Prefer routes without mapped toll roads</small></span><input type="checkbox" id="avoidTolls" '+(w.avoidTolls?'checked':'')+'></label>'}
function routePreferenceChange(el){
 if(el.id==='avoidTolls'){w.avoidTolls=el.checked;invalidateRoute();drawRoute();render();status(w.avoidTolls?'Avoid tolls enabled':'Toll roads allowed');if(w.avoidTolls&&VALHALLA_ENABLED&&w.points.length>=2&&!routeBusy)calculateRoute();else scheduleRoute();return true}
 if(el.id==='transitWhen'){w.transitWhen=el.value;w.transitDate=w.transitDate||localDateTime();invalidateRoute();drawRoute();render();return true}
 if(el.id==='transitDate'){w.transitDate=el.value;invalidateRoute();drawRoute();render();return true}
 return false
}
function externalTransitURL(points){
 if(points.length!==2||points.some(p=>!valid(p)))return '';
 const params=new URLSearchParams({api:'1',origin:points[0].lat+','+points[0].lng,destination:points[1].lat+','+points[1].lng,travelmode:'transit'});
 return 'https://www.google.com/maps/dir/?'+params.toString()
}
function transitFallback(){const url=externalTransitURL(w.points);return '<div class="transit-fallback">'+(url?'<a class="secondary transit-external" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+icon('directions')+' Open in Google Maps</a>':'<p class="plus-message">Choose exactly two stops to open transit directions.</p>')+'<a class="plus-link" href="https://transportnsw.info/trip" target="_blank" rel="noopener noreferrer">NSW official trip planner ↗</a><p class="plus-message">External planners receive the selected points only when you open the link. Confirm services and fares with the transport operator.</p></div>'}
function transitContent(r){
 let html=modeSelector()+routeFields();
 if(w.points.length>2)html+=note('Public transport supports two points per journey. Remove intermediate stops to plan this trip.');
 if(TRANSIT_PROVIDER_ENABLED){
  html+='<div class="transit-time"><label class="field">When<select id="transitWhen"><option value="now" '+(!w.transitWhen||w.transitWhen==='now'?'selected':'')+'>Leave now</option><option value="depart" '+(w.transitWhen==='depart'?'selected':'')+'>Depart at</option><option value="arrive" '+(w.transitWhen==='arrive'?'selected':'')+'>Arrive by</option></select></label>'+(w.transitWhen&&w.transitWhen!=='now'?'<label class="field">Date and time<input id="transitDate" type="datetime-local" value="'+esc(w.transitDate||localDateTime())+'"></label>':'')+'</div>';
  html+=btn(routeBusy?'Finding public transport…':'Find public transport','route','primary',routeBusy||w.points.length!==2);
  if(transitError)html+='<p class="transit-notice" role="status">'+esc(transitError)+'</p>';
  if(r?.transit)html+=transitResults(r);
  html+='<p class="plus-message">Times use your device’s time zone. Selected coordinates are sent to Transitous when you search. Results depend on available feeds. <a href="https://transitous.org/sources/" target="_blank" rel="noopener">Transitous · data sources</a> · <a href="https://github.com/hellven73/pixelmaps/issues" target="_blank" rel="noopener">Contact</a></p>';
 }else html+='<p class="transit-notice">Use the external journey planner to see actual timetables and connections. In-map timetable routing is not connected yet.</p>';
 return html+transitFallback();
}
function transitResults(r){
 const routes=w.routes.filter(v=>v.transit);
 const rows=routes.map((v,i)=>'<button class="transit-option '+(v===r?'selected':'')+'" data-route="'+w.routes.indexOf(v)+'" aria-pressed="'+(v===r)+'"><span class="transit-option-head"><strong>'+esc(fmtTime(v.duration))+'</strong><span>'+esc(transitClock(v.startTime))+' – '+esc(transitClock(v.endTime))+'</span></span><span class="transit-pills">'+v.transitLegs.filter(l=>!transitIsWalk(l.mode)).map(l=>'<span class="transit-pill" style="--line-color:'+transitLegColor(l.mode)+'">'+icon(transitModeIcon(l.mode))+esc(l.route||transitLabel(l.mode))+'</span>').join('')+'</span><small>'+esc(v.transfers===0?'Direct service':v.transfers===1?'1 transfer':v.transfers+' transfers')+(v.walkDistance>0?' · '+esc(fmtKm(v.walkDistance))+' walk':'')+'</small></button>').join('');
 const legs=r.transitLegs.map((l,i)=>'<div class="transit-leg" style="--line-color:'+transitLegColor(l.mode)+'"><span class="transit-leg-icon">'+icon(transitModeIcon(l.mode))+'</span><div class="transit-leg-body"><div class="transit-leg-heading"><strong>'+esc(transitLabel(l.mode)+(l.route?' '+l.route:''))+'</strong><span>'+esc(fmtTime(l.duration))+'</span></div><div class="transit-stop"><span>'+esc(transitClock(l.startTime))+'</span><strong>'+esc(l.from)+'</strong></div>'+(l.headsign&&!transitIsWalk(l.mode)?'<small>Towards '+esc(l.headsign)+'</small>':'')+(l.platform?'<small>Platform '+esc(l.platform)+'</small>':'')+'<div class="transit-stop"><span>'+esc(transitClock(l.endTime))+'</span><strong>'+esc(l.to)+'</strong></div>'+(l.agency?'<small>'+esc(l.agency)+'</small>':'')+(l.realTime?'<small>Real-time feed supplied</small>':!transitIsWalk(l.mode)?'<small>Scheduled time</small>':'')+(l.stops?.length?'<details class="transit-intermediate"><summary>'+l.stops.length+' intermediate stop'+(l.stops.length===1?'':'s')+'</summary>'+l.stops.map(p=>'<div class="transit-stop"><span>'+esc(transitClock(p.time))+'</span><strong>'+esc(p.name)+'</strong></div>').join('')+'</details>':'')+(l.coords.length<2?'<small>Route shape unavailable for this leg</small>':'')+'</div></div>').join('');
 return '<div class="transit-result-header"><strong>Journey options</strong><small>'+esc(transitDate(r.startTime))+'</small></div>'+(r.calculatedAt&&Date.now()-r.calculatedAt>120000?'<p class="transit-notice">Previously calculated journey. Search again for updated times.</p>':'')+'<div class="transit-options">'+rows+'</div><div class="transit-result-header"><strong>Journey details</strong><small>'+esc(fmtTime(r.duration))+'</small></div>'+legs+(r.partialGeometry?note('Some leg geometry is unavailable. Only provider-supplied paths are drawn; gaps are not invented.'):'')+'<div class="btnrow">'+btn(icon('focus')+' Show on map','fit','secondary')+btn(icon('share')+' Share','share','ghost')+'</div>';
}
function profTransitBlocked(){if(w.profile!=='transit')return false;if(!TRANSIT_PROVIDER_ENABLED||w.points.length!==2){toast('Choose two stops; use the public transport planner link.');return true}return false}
function decodeTransitPolyline(encoded,precision=6){
 if(typeof encoded!=='string'||encoded.length>1000000)return [];
 const factor=10**precision,out=[];let i=0,lat=0,lng=0;
 const read=()=>{let b,result=0,shift=0;do{if(i>=encoded.length||shift>30)throw Error('Incomplete polyline');b=encoded.charCodeAt(i++)-63;if(b<0||b>63)throw Error('Invalid polyline');result|=(b&31)<<shift;shift+=5}while(b>=32);return result&1?~(result>>1):result>>1};
 try{while(i<encoded.length){lat+=read();lng+=read();const p=[lat/factor,lng/factor];if(!valid({lat:p[0],lng:p[1]}))return [];out.push(p);if(out.length>20000)return []}}catch{return []}
 return out
}
function transitGeometry(leg){
 const g=leg.legGeometry;if(!g)return [];
 let coords=[];
 if(typeof g.points==='string')coords=decodeTransitPolyline(g.points,Number.isInteger(g.precision)&&g.precision>=5&&g.precision<=7?g.precision:6);
 else if(g.type==='LineString'&&Array.isArray(g.coordinates))coords=g.coordinates.filter(p=>Array.isArray(p)&&valid({lat:p[1],lng:p[0]})).map(([lng,lat])=>[lat,lng]);
 if(coords.length<2)return [];
 const point=p=>p&&typeof p.lat==='number'&&typeof (p.lon??p.lng)==='number'?{lat:p.lat,lng:p.lon??p.lng}:null,from=point(leg.from),to=point(leg.to);
 if(!valid(from)||!valid(to))return coords;
 const pp=coords.map(([lat,lng])=>({lat,lng})),cum=[0];for(let i=1;i<pp.length;i++)cum.push(cum.at(-1)+hav(pp[i-1],pp[i]));
 // Some GTFS shapes include portions before boarding or after alighting. Clip to
 // the closest valid pair, including loops and reversed shapes, never draw a fabricated connector.
 const near=p=>pp.map((v,i)=>({i,d:hav(v,p)})).sort((a,b)=>a.d-b.d).slice(0,24).filter(x=>x.d<300);
 const starts=near(from),ends=near(to),direct=hav(from,to),duration=Number(leg.duration)||0,walk=transitIsWalk(leg.mode);
 const maxLen=Math.max(direct*2+1200,duration*(walk?4:75)+900);
 let best=null;
 for(const a of starts)for(const b of ends){if(a.i===b.i)continue;const length=Math.abs(cum[b.i]-cum[a.i]);if(length>maxLen||length<direct*.70)continue;
 const score=(a.d+b.d)*3+length*.2;if(!best||score<best.score)best={a:a.i,b:b.i,score}}
 if(!best)return [];
 let segment=best.a<best.b?coords.slice(best.a,best.b+1):coords.slice(best.b,best.a+1).reverse();
 // Very large artificial jumps are a known sign of invalid transit shape data.
 const maxJump=walk?Math.max(1000,direct+200):Math.max(3000,duration*60);
 if(segment.some((p,i)=>i&&hav({lat:segment[i-1][0],lng:segment[i-1][1]},{lat:p[0],lng:p[1]})>maxJump))return [];
 return segment
}
function transitPointName(p,fallback){const name=String(p?.name||'');return !name||['START','END'].includes(name)?fallback:name}
function normalizeTransit(it,points){
 if(!it||!Array.isArray(it.legs)||!it.legs.length||!Number.isFinite(+new Date(it.startTime))||!Number.isFinite(+new Date(it.endTime)))return null;
 const legs=it.legs.map((l,i)=>{
  const startTime=l.startTime||l.from?.departure,endTime=l.endTime||l.to?.arrival,coords=transitGeometry(l);
  const seconds=Number(l.duration),fallbackSeconds=(+new Date(endTime)-+new Date(startTime))/1000;
  return {mode:String(l.mode||''),fromPoint:valid({lat:l.from?.lat,lng:l.from?.lon??l.from?.lng})?{lat:Number(l.from.lat),lng:Number(l.from.lon??l.from.lng)}:null,toPoint:valid({lat:l.to?.lat,lng:l.to?.lon??l.to?.lng})?{lat:Number(l.to.lat),lng:Number(l.to.lon??l.to.lng)}:null,route:String(l.displayName||l.routeShortName||l.routeLongName||''),headsign:String(l.headsign||''),from:transitPointName(l.from,i===0?points[0].name:'Boarding stop'),to:transitPointName(l.to,i===it.legs.length-1?points[1].name:'Alighting stop'),platform:String(l.from?.track||l.from?.platformCode||''),startTime,endTime,duration:Number.isFinite(seconds)&&seconds>=0?seconds:Math.max(0,Number.isFinite(fallbackSeconds)?fallbackSeconds:0),distance:l.distance!=null&&Number.isFinite(+l.distance)&&+l.distance>=0?+l.distance:coords.reduce((sum,p,i)=>i?sum+hav({lat:coords[i-1][0],lng:coords[i-1][1]},{lat:p[0],lng:p[1]}):sum,0),coords,realTime:l.realTime===true,stops:(l.intermediateStops||[]).map(p=>({name:String(p.name||'Stop'),time:p.departure||p.arrival})),agency:String(l.agencyName||'')};
 });
 if(!legs.some(l=>!transitIsWalk(l.mode)&&l.mode)||legs.some(l=>l.mode==='AIRPLANE'))return null;
 const duration=Number(it.duration),fallbackDuration=(+new Date(it.endTime)-+new Date(it.startTime))/1000;
 if(fallbackDuration<0)return null;
 const coords=legs.flatMap(l=>l.coords.length>=2?l.coords:[l.fromPoint,l.toPoint].filter(Boolean).map(p=>[p.lat,p.lng])),distance=legs.reduce((sum,l)=>sum+l.distance,0);
 return {transit:true,calculatedAt:Date.now(),coords,transitLegs:legs,partialGeometry:legs.some(l=>l.coords.length<2),distance,duration:Number.isFinite(duration)&&duration>=0?duration:fallbackDuration,startTime:it.startTime,endTime:it.endTime,transfers:Number.isInteger(it.transfers)&&it.transfers>=0?it.transfers:Math.max(0,legs.filter(l=>!transitIsWalk(l.mode)).length-1),walkDistance:legs.filter(l=>transitIsWalk(l.mode)).reduce((sum,l)=>sum+l.distance,0),legs:[]};
}
let lastTransitRequest=0;
const transitCache=new Map();
async function requestTransit(points){
 if(!TRANSIT_PROVIDER_ENABLED)throw Error('In-map timetable routing is not connected.');
 if(points.length!==2)throw Error('Public transport requires exactly two stops.');
 const query=new URLSearchParams({fromPlace:points[0].lat.toFixed(6)+','+points[0].lng.toFixed(6),toPlace:points[1].lat.toFixed(6)+','+points[1].lng.toFixed(6),detailedLegs:'true',timetableView:'true',numItineraries:'3',maxItineraries:'4'});
 if(w.transitWhen&&w.transitWhen!=='now'){
  const d=new Date(w.transitDate||localDateTime());if(!Number.isFinite(+d))throw Error('Choose a valid date and time.');
  query.set('time',d.toISOString());query.set('arriveBy',String(w.transitWhen==='arrive'));
 }
 const key=query.toString(),cached=transitCache.get(key);
 if(cached&&Date.now()-cached.at<60000)return structuredClone(cached.routes);
 if(Date.now()-lastTransitRequest<2000)throw Error('Please wait a moment before searching again.');
 lastTransitRequest=Date.now();
 let data;
 try{data=await getJSON('https://api.transitous.org/api/v6/plan?'+key,{referrerPolicy:'strict-origin-when-cross-origin'})}catch{throw Error('Transitous could not return a journey. Try again later or use the external planner.')}
 if(!Array.isArray(data.itineraries))throw Error('Timetable results unavailable; try the external planner.');
 const routes=data.itineraries.map(it=>normalizeTransit(it,points)).filter(Boolean).slice(0,4);
 if(!routes.length)throw Error('No public transport connection was found for these stops and time.');
 transitCache.set(key,{at:Date.now(),routes});if(transitCache.size>15)transitCache.delete(transitCache.keys().next().value);
 return structuredClone(routes);
}

/* Toll-avoiding driving: explicit user queries, identified client, bounded in-memory cache. */
const VALHALLA_ENABLED=true;
const valhallaCache=new Map();
let valhallaLast=0;
function tollPlannerLink(){
 if(w.profile!=='car'||!w.avoidTolls||w.points.length<2)return '';
 const pts=w.points.map(p=>p.lat+','+p.lng),q=new URLSearchParams({api:'1',origin:pts[0],destination:pts.at(-1),travelmode:'driving',avoid:'tolls'});
 if(pts.length>2&&pts.length<=11)q.set('waypoints',pts.slice(1,-1).join('|'));
 return '<p class="plus-message">Toll settings rely on mapped road data. <a href="https://valhalla.github.io/valhalla/" target="_blank" rel="noopener">Routing: Valhalla</a> · '+(pts.length<=11?'<a href="https://www.google.com/maps/dir/?'+esc(q.toString())+'" target="_blank" rel="noopener noreferrer">Alternative toll-avoidance planner ↗</a>':'Verify charges with road operators.')+'</p>';
}
function valhallaStep(m,coords){
 const n=Number(m.type),type=n>=1&&n<=3?'depart':n>=4&&n<=6?'arrive':n===26||n===27?'roundabout':n===19||n===20||n===18?'merge':n===22||n===23||n===24?'fork':'turn';
 const modifier=([9,10,11,18,20,23].includes(n)?'right':[14,15,16,19,21,24].includes(n)?'left':[12,13].includes(n)?'uturn':'straight');
 const point=coords[m.begin_shape_index];return {distance:Math.max(0,Number(m.length)||0)*1000,duration:Math.max(0,Number(m.time)||0),name:String(m.street_names?.[0]||''),instruction:String(m.instruction||''),type,modifier,point:point?{lat:point[0],lng:point[1]}:null};
}
function normalizeTollRoute(trip){
 if(!trip||!trip.summary||trip.summary.has_toll!==false||!Array.isArray(trip.legs)||!trip.legs.length)return null;
 if(trip.legs.some(l=>l.summary?.has_toll===true))return null;
 const coords=[],legs=[];
 for(const l of trip.legs){
  const line=decodeTransitPolyline(l.shape,6);
  if(line.length<2)return null;
  coords.push(...(coords.length?line.slice(1):line));
  legs.push({distance:Number(l.summary?.length||0)*1000,duration:Number(l.summary?.time||0),steps:(l.maneuvers||[]).map(m=>valhallaStep(m,line))});
 }
 const distance=Number(trip.summary.length)*1000,duration=Number(trip.summary.time);
 if(!Number.isFinite(distance)||!Number.isFinite(duration)||distance<=0||duration<0)return null;
 return {distance,duration,coords,legs,avoidTolls:true,tollDetected:false,provider:'valhalla'};
}
async function requestTollRoute(points,alternatives=true){
 if(points.length<2||points.length>18)throw Error('Choose 2–18 stops.');
 const payload={locations:points.map(p=>({lat:+p.lat.toFixed(6),lon:+p.lng.toFixed(6),type:'break'})),costing:'auto',costing_options:{auto:{use_tolls:0,exclude_tolls:true}},units:'kilometers',language:'en-US',alternates:alternatives&&points.length===2?2:0};
 const key=JSON.stringify(payload),cached=valhallaCache.get(key);
 if(cached&&Date.now()-cached.at<120000)return structuredClone(cached.routes);
 if(Date.now()-valhallaLast<2000)throw Error('Wait a moment before requesting another toll-free route.');
 valhallaLast=Date.now();
 const fetchRoutes=async body=>{const query=new URLSearchParams({json:JSON.stringify(body)});return getJSON('https://valhalla1.openstreetmap.de/route?'+query,{headers:{'X-Client-Id':'hellven73.github.io/pixelmaps'},allowHttpError:true})};
 let data;try{data=await fetchRoutes(payload)}catch{throw Error('The toll-avoidance router is unavailable. You can try the alternative toll-avoidance planner.')}
 let routes=[data.trip,...(data.alternates||[]).map(v=>v.trip)].map(normalizeTollRoute).filter(Boolean);
 if(!routes.length&&(data.error_code===442||data.trip)){
  // A strict exclusion sometimes rejects a reachable endpoint. Retry the strong
  // toll-avoidance preference, but still require explicit confirmation of no toll segments.
  const delay=Math.max(0,2050-(Date.now()-valhallaLast));if(delay)await new Promise(resolve=>setTimeout(resolve,delay));valhallaLast=Date.now();
  const relaxed={...payload,costing_options:{auto:{use_tolls:0}}};
  try{data=await fetchRoutes(relaxed);routes=[data.trip,...(data.alternates||[]).map(v=>v.trip)].map(normalizeTollRoute).filter(Boolean)}catch{throw Error('The toll-avoidance service did not return a route.')}
 }
 if(!routes.length)throw Error('No route without mapped toll segments was returned. Try another accessible start or destination.');
 valhallaCache.set(key,{at:Date.now(),routes});if(valhallaCache.size>15)valhallaCache.delete(valhallaCache.keys().next().value);
 return structuredClone(routes)
}
