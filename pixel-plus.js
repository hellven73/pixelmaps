'use strict';
/* Supplemental tools use the existing map, routing service, local workspace and UI. */
const plusTools=[
 ['discover','explore','Pixel Explore','Find real mapped places around a selected area.'],
 ['golden','sun','Golden Hour','Plan a route around local sunrise or sunset.'],
 ['budget','clock','Time Budget','Find destinations within your round-trip travel budget.'],
 ['adventure','bookmark','Adventure','Keep a private record of places and walks you choose to log.']
];
const plusCategories=[
 ['sights','Attractions','tourism:attraction','landmark'],['gems','Heritage & memorials','historic','landmark'],['views','Scenic viewpoints','tourism:viewpoint','pin'],
 ['trails','Trailheads','highway:trailhead','walk'],['parks','Parks','leisure:park','park'],['beaches','Beaches','natural:beach','park'],['food','Restaurants','amenity:restaurant','food'],['coffee','Cafés','amenity:cafe','coffee'],['hotels','Hotels','tourism:hotel','pin'],['architecture','Historic buildings','historic:building','landmark'],['museums','Museums','tourism:museum','landmark'],['shops','Shops','shop','shopping'],['transport','Stations','railway:station','train'],['art','Public art','tourism:artwork','landmark']
];
const plusState={category:'sights',radius:5,accessible:false,origin:null,places:[],discoverMessage:'',discoverBusy:false,discoverToken:0,view:'list',gold:null,goldBusy:false,goldMessage:'',budgetMin:60,budgetDistance:10,budgetStay:15,budget:[],budgetMessage:'',budgetBusy:false,budgetOrigin:null,collection:'all'};
const plusCache=new Map();
function plusOrigin(){return plusState.origin||selectedPlace||map?.getCenter()||{lat:w.center[0],lng:w.center[1],name:'Map centre'}}
function collectionData(){if(!Array.isArray(store.collections))store.collections=[['favourites','Favourites','★'],['want','Want to visit','◎'],['restaurants','Restaurants','🍴'],['walks','Scenic walks','♧'],['holiday','Holiday destinations','✈']].map(([id,name,symbol])=>({id,name,symbol}));return store.collections}
function adventureData(){if(!store.adventure||!Array.isArray(store.adventure.places)||!Array.isArray(store.adventure.walks))store.adventure={places:[],walks:[],journal:[],challenges:[]};store.adventure.journal??=[];store.adventure.challenges??=[];return store.adventure}
function plusHero(iconName,title,subtitle){return '<div class="plus-hero"><span class="plus-icon">'+icon(iconName)+'</span><div><h3>'+esc(title)+'</h3><p>'+esc(subtitle)+'</p></div></div>'}
function plusCard(id,ico,title,desc){return '<button class="explore-card" data-nav="'+id+'"><span class="explore-icon">'+icon(ico)+'</span><span class="explore-text"><strong>'+esc(title)+'</strong><small>'+esc(desc)+'</small></span><span class="chevron-icon">'+icon('right')+'</span></button>'}
function plusExploreHome(){return plusCard('discover','explore','Discover nearby','Viewpoints, trails, heritage, beaches and more')+plusCard('golden','sun','Golden hour','Plan the perfect daylight trip')+plusCard('budget','clock','Time budget','Find a trip that fits your time')}
function plusOriginLabel(p=plusOrigin()){return p?.name||'Map centre'}
function plusOriginControls(){return '<div class="plus-origin"><div><small>Search area</small><strong>'+esc(plusOriginLabel())+'</strong></div>'+btn('Use map centre','plus-origin','secondary')+'</div>'}
function plusCategoryOptions(){return plusCategories.map(([k,n])=>'<option value="'+k+'" '+(plusState.category===k?'selected':'')+'>'+esc(n)+'</option>').join('')}
function plusPlaceRows(list,action){return '<div class="plus-list">'+list.map((p,i)=>'<div class="plus-place"><button class="plus-place-main" data-plus-place="'+i+'" data-plus-source="'+action+'"><span class="place-list-icon">'+icon('pin')+'</span><span><strong>'+esc(p.name)+'</strong><small>'+esc(p.detail||p.kind||'Mapped place')+'</small><small>'+esc(p.roundTime!=null?fmtTime(p.roundTime)+' round trip · '+fmtKm(p.roundDistance):action==='adventure'?'Visited '+(p.date||'').slice(0,10):fmtKm(p.distance||0)+' straight-line')+'</small></span>'+icon('right')+'</button>'+(action==='budget'?btn('Build round trip','plus-round-'+i,'secondary'):action==='discover'?'<button class="text-action" data-action="plus-visit-'+i+'">'+icon('check')+' Mark visited</button>':'')+'</div>').join('')+'</div>'}
function discoverContent(){let p=plusState;return plusHero('explore','Find something new','Find viewpoints, parks, culture and local amenities.')+plusOriginControls()+section('Explore collections','<div class="plus-presets"><button data-action="plus-preset-views">Scenic photography</button><button data-action="plus-preset-parks">Nature escapes</button><button data-action="plus-preset-gems">Local heritage</button><button data-action="plus-preset-beaches">Coastal discoveries</button></div>')+'<div class="plus-fields"><label class="field">Category<select id="plusCategory">'+plusCategoryOptions()+'</select></label><label class="field">Radius (km)<select id="plusRadius">'+[1,3,5,10,20].map(v=>'<option '+(p.radius===v?'selected':'')+'>'+v+'</option>').join('')+'</select></label></div><label class="setting-row"><span><strong>Wheelchair access only</strong><small>Only places explicitly marked accessible in the map data.</small></span><input id="plusAccessible" type="checkbox" '+(p.accessible?'checked':'')+'></label>'+btn(p.discoverBusy?'Searching…':'Find places','plus-discover','primary',p.discoverBusy)+'<div class="btnrow">'+btn('List view','plus-list','secondary',!p.places.length)+btn('Full-screen map','plus-map','secondary',!p.places.length)+'</div>'+(p.discoverMessage?'<p role="status" class="plus-message">'+esc(p.discoverMessage)+'</p>':'')+(p.places.length?plusPlaceRows(p.places,'discover'):empty('Explore your area','Select a category and find nearby mapped places.'))+note('Heritage and viewpoints can be interesting lesser-known spots; no popularity or safety ranking is inferred. Observe access restrictions and opening information.')}
async function plusNearby(origin,category,radius,accessible=false){
 const spec=plusCategories.find(c=>c[0]===category)||plusCategories[0];const key=[origin.lat.toFixed(3),origin.lng.toFixed(3),category,radius,accessible].join('|');
 if(plusCache.has(key)&&Date.now()-plusCache.get(key).at<300000)return plusCache.get(key).places;
 const wait=Math.max(0,1150-(Date.now()-lastSearch));if(wait)await new Promise(r=>setTimeout(r,wait));lastSearch=Date.now();
 const data=await getJSON('https://photon.komoot.io/reverse?'+new URLSearchParams({lat:origin.lat,lon:origin.lng,limit:'30',osm_tag:spec[2]}));
 const seen=new Set();let places=convertPhoton(data,spec[1]).filter(p=>p.mappedName&&p.name&&hav(origin,p)<=radius*1000&&(!accessible||p.extra?.wheelchair==='yes')).map(p=>({...p,distance:hav(origin,p)})).sort((a,b)=>a.distance-b.distance).filter(p=>{let k=p.name.toLowerCase();if(seen.has(k))return false;seen.add(k);return true}).slice(0,20);
 plusCache.set(key,{at:Date.now(),places});if(plusCache.size>40)plusCache.delete(plusCache.keys().next().value);return places;
}
async function scenicPointFallback(routes){
 const pts=routes.flatMap(routePoints);if(!pts.length)return null;
 const centre=pts[Math.floor(pts.length/2)],radius=clamp(Math.ceil(Math.max(...sampleLine(pts,20).map(p=>hav(centre,p)))/1000)+1,1,10);
 const out={};for(const [key,cat] of [['parks','parks'],['views','views'],['beaches','beaches']]){try{out[key]=await plusNearby(centre,cat,radius)}catch{out[key]=null}}
 return Object.values(out).some(Array.isArray)?out:null;
}
function showPlusPins(places,origin){drawSearchPlaces(places,origin);if(map&&places.length){let pad=panelPadding(),sz=map.getSize();map.fitBounds(L.latLngBounds([origin,...places].map(asPoint)),{maxZoom:15,paddingTopLeft:[Math.min(pad.left,sz.x*.48),Math.min(pad.top,sz.y*.3)],paddingBottomRight:[35,Math.min(pad.bottom,sz.y*.5)]})}}
async function loadPlusDiscovery(){
 const p=plusState,token=++p.discoverToken,origin={...asPoint(plusOrigin()),name:plusOriginLabel()};p.origin=origin;p.discoverBusy=true;p.discoverMessage='Finding mapped places…';p.places=[];render();
 try{const found=await plusNearby(origin,p.category,p.radius,p.accessible);if(token!==p.discoverToken)return;p.places=found;p.discoverMessage=found.length?found.length+' nearby mapped places':'No matching mapped places found. Try a larger radius or another category.';if(activeTool==='discover')showPlusPins(found,origin)}
 catch(e){if(token===p.discoverToken)p.discoverMessage='Search unavailable. '+e.message}finally{if(token===p.discoverToken){p.discoverBusy=false;if(activeTool==='discover')render()}}
}
function localClock(iso){return typeof iso==='string'&&iso.includes('T')?iso.split('T')[1].slice(0,5):'Unavailable'}
function sunWindow(lat,date,rise,set){
 if(!/^\d\d:\d\d$/.test(rise)||!/^\d\d:\d\d$/.test(set)||!date)return null;
 const doy=Math.floor((Date.parse(date+'T12:00:00Z')-Date.UTC(+date.slice(0,4),0,0))/86400000);
 const phi=deg(lat),dec=deg(23.44)*Math.sin(2*Math.PI*(284+doy)/365.2422);
 const hour=a=>{const x=(Math.sin(deg(a))-Math.sin(phi)*Math.sin(dec))/(Math.cos(phi)*Math.cos(dec));return Math.abs(x)<=1?Math.acos(x)*180/Math.PI*4:null};
 const h0=hour(-.833),h1=hour(6);if(h0===null||h1===null)return null;
 const delta=Math.max(0,Math.round(h0-h1));if(!Number.isFinite(delta)||delta>240)return null;
 return {morning:[parseTime(rise),parseTime(rise)+delta],evening:[parseTime(set)-delta,parseTime(set)],duration:delta};
}
function weatherLabel(code){return code===0?'Clear':code<=3?'Cloudy':code<=48?'Fog':code<=67?'Drizzle or rain':code<=77?'Snow':code<=82?'Rain showers':code<=86?'Snow showers':code>=95?'Thunderstorms':'Unclassified conditions'}
function goldenContent(){let g=plusState.gold,r=selectedRoute();let output=plusHero('sun','Plan for the light','Local daylight times and approximate golden-hour windows.')+plusOriginControls()+btn(plusState.goldBusy?'Loading…':'Get daylight & forecast','plus-golden','primary',plusState.goldBusy)+(plusState.goldMessage?'<p role="status">'+esc(plusState.goldMessage)+'</p>':'');
 if(g){let win=sunWindow(g.origin.lat,g.date,g.rise,g.set);output+='<div class="gold-card"><span>'+esc(g.date+' · '+g.zone)+'</span><div class="stats-grid">'+metric('Sunrise',g.rise)+metric('Sunset',g.set)+'</div>'+(win?'<div class="stats-grid">'+metric('Morning golden light',formatClock(win.morning[0])+'–'+formatClock(win.morning[1]))+metric('Evening golden light',formatClock(win.evening[0])+'–'+formatClock(win.evening[1]))+'</div>':'<p>Golden-hour window unavailable for these daylight conditions.</p>')+(g.weather!==null?'<p>'+esc(weatherLabel(g.weather))+' · '+esc(g.temp)+'°C high · '+esc(g.rain)+'% maximum precipitation probability</p>':'')+'</div>';
 if(r&&win){const end=w.points.at(-1),match=end&&hav(end,g.origin)<1500,departure=win.evening[0]-Math.ceil(r.duration/60);output+='<div class="info-card"><h3>Route timing</h3><p>'+esc(fmtTime(r.duration))+' travel time. '+(match?'To reach your endpoint at the start of evening golden hour, leave around <strong>'+(departure<0?formatClock(departure+1440)+' previous day':formatClock(departure))+'</strong> (local time).':'Use the route endpoint as your daylight location for accurate timing.')+'</p></div>'}
 }
 return output+btn('Use route destination','plus-golden-end','secondary',!w.points.length)+btn('Find nearby viewpoints','plus-views','secondary')+note('Golden light is estimated from solar elevation above the horizon; buildings, terrain and weather may change visibility. Never enter restricted land or explore unsafe locations after dark. Forecast: Open-Meteo.')
}
async function loadGolden(){
 const p=plusState,origin={...asPoint(plusOrigin()),name:plusOriginLabel()};p.origin=origin;p.goldBusy=true;p.gold=null;p.goldMessage='';render();
 try{let d=await getJSON('https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({latitude:origin.lat,longitude:origin.lng,daily:'sunrise,sunset,weather_code,temperature_2m_max,precipitation_probability_max',timezone:'auto',forecast_days:'1'}));let x=d.daily;if(!x?.time?.length)throw Error('No forecast data');p.gold={origin,date:x.time[0],zone:d.timezone||'Local time',rise:localClock(x.sunrise?.[0]),set:localClock(x.sunset?.[0]),weather:Number.isFinite(x.weather_code?.[0])?x.weather_code[0]:null,temp:x.temperature_2m_max?.[0]??'—',rain:x.precipitation_probability_max?.[0]??'—'};if(!/^\d\d:\d\d$/.test(p.gold.rise)||!/^\d\d:\d\d$/.test(p.gold.set))p.goldMessage='Sunrise or sunset is unavailable for these daylight conditions.'}
 catch(e){p.goldMessage='Daylight service unavailable. '+e.message}finally{p.goldBusy=false;if(activeTool==='golden')render()}
}
function budgetContent(){let p=plusState;return plusHero('clock','Make the most of your time','Check actual out-and-back route estimates.')+plusOriginControls()+modeSelector()+'<div class="plus-fields"><label class="field">Time available<select id="plusBudgetMin">'+[[30,'30 minutes'],[60,'1 hour'],[120,'2 hours'],[240,'Half a day'],[480,'Full day']].map(([v,n])=>'<option value="'+v+'" '+(p.budgetMin===v?'selected':'')+'>'+n+'</option>').join('')+'</select></label><label class="field">Maximum distance (km)<input id="plusBudgetDistance" type="number" min="1" max="100" value="'+p.budgetDistance+'"></label></div><label class="field">Time at destination (minutes)<input id="plusBudgetStay" type="number" min="0" max="180" value="'+p.budgetStay+'"></label><label class="field">Destination type<select id="plusCategory">'+plusCategoryOptions()+'</select></label>'+btn(p.budgetBusy?'Checking travel times…':'Find round trips','plus-budget','primary',p.budgetBusy)+(p.budgetMessage?'<p role="status" class="plus-message">'+esc(p.budgetMessage)+'</p>':'')+(p.budget.length?plusPlaceRows(p.budget,'budget'):empty('Choose your time budget','Nearby destinations will be checked against the route network.'))+note('Includes the selected visit duration and both travel legs. Routing estimates do not include traffic, parking or real-time closures.')}
async function loadBudget(){
 const p=plusState,origin={...asPoint(plusOrigin()),name:plusOriginLabel()},profile=w.profile,min=p.budgetMin,dist=p.budgetDistance,stay=p.budgetStay;p.budgetBusy=true;p.budget=[];p.budgetOrigin=origin;p.budgetMessage='Finding nearby destinations…';render();
 try{let found=(await plusNearby(origin,p.category,Math.min(20,dist/2))).slice(0,10);if(!found.length){p.budgetMessage='No mapped candidates nearby.';return}p.budgetMessage='Checking network travel time and distance…';if(activeTool==='budget')render();
 const all=[origin,...found],j=await routeFetch('table/v1/driving/'+geoCoords(all)+'?annotations=duration,distance&generate_hints=false',profile);
 if(j.code!=='Ok'||!j.durations||!j.distances)throw Error('Distance/time matrix unavailable for this travel mode');
 p.budget=found.map((v,i)=>{let a=j.durations[0]?.[i+1],b=j.durations[i+1]?.[0],c=j.distances[0]?.[i+1],d=j.distances[i+1]?.[0];if(![a,b,c,d].every(Number.isFinite))return null;return {...v,roundTime:a+b+stay*60,roundDistance:c+d,stay,profile}}).filter(v=>v&&v.roundTime<=min*60&&v.roundDistance<=dist*1000).sort((a,b)=>a.roundTime-b.roundTime);
 p.budgetMessage=p.budget.length?p.budget.length+' estimated round trips within your limit':'No checked destinations fit both limits.';if(activeTool==='budget')showPlusPins(p.budget,origin)
 }catch(e){p.budgetMessage='Budget search unavailable. '+e.message}finally{p.budgetBusy=false;if(activeTool==='budget')render()}
}
function logVisited(p){if(!valid(p))return;let a=adventureData();if(a.places.some(x=>x.name===p.name&&hav(x,p)<30))return toast('Already in your private adventure log');a.places.push({...asPoint(p),name:p.name,detail:p.detail||'',date:new Date().toISOString()});save();toast('Visited place added privately');if(activeTool==='adventure')render()}
function adventureContent(){const a=adventureData(),total=a.walks.reduce((s,v)=>s+v.distance,0);return plusHero('bookmark','Your exploration log','Manual logging only. No background location tracking.')+'<div class="stats-grid">'+metric('Discovered places',a.places.length)+metric('Completed walks',a.walks.length)+metric('Logged distance',fmtKm(total))+metric('Achievements',[a.places.length>=1,a.places.length>=5,a.places.length>=15,a.walks.length>=1,a.walks.length>=5].filter(Boolean).length+'/5')+'</div>'+btn('Show visited places on map','plus-adventure-map','primary',!a.places.length)+btn('Log selected walking route','plus-log-walk','secondary',!selectedRoute()||w.profile!=='foot')+btn('Record GPS journey (optional)','plus-replay','secondary')+section('Milestones',['First discovery','Five places','Fifteen places','First completed walk','Five completed walks'].map((s,i)=>'<div class="plus-check">'+icon([a.places.length>=1,a.places.length>=5,a.places.length>=15,a.walks.length>=1,a.walks.length>=5][i]?'check':'bookmark')+' '+s+'</div>').join(''))+section('Custom challenges',a.challenges.map((c,i)=>'<div class="plus-check"><span>'+esc(c.text)+'</span>'+btn(c.done?'Completed ✓':'Mark complete','plus-challenge-'+i,'ghost')+'</div>').join('')+btn('New challenge','plus-new-challenge','secondary'))+section('Travel journal',a.journal.slice().reverse().map(j=>'<div class="info-card"><small>'+esc(j.date.slice(0,10))+'</small><p>'+esc(j.text)+'</p></div>').join('')+btn('Add journal entry','plus-journal','secondary'))+section('Visited places',a.places.length?plusPlaceRows(a.places.map(p=>({...p,distance:0})),'adventure'):empty('No visits logged','Mark a place visited from Explore.'))+btn('Delete adventure log','plus-delete-log','danger')+note('Only log routes you actually completed. Never take risks to earn achievements. Entries stay on this browser unless you export or share them separately. GPS recordings have separate controls in Journey Replay.')}
function savedCollectionsContent(){const cols=collectionData(),filter=plusState.collection;let ps=store.places.filter(p=>filter==='all'||(p.collection||'favourites')===filter);
 return plusHero('bookmark','Your saved places','Collections and notes stay on this device.')+'<label class="field">Collection<select id="plusCollection"><option value="all">All saved places ('+store.places.length+')</option>'+cols.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===filter?'selected':'')+'>'+esc(c.symbol+' '+c.name)+'</option>').join('')+'</select></label><div class="btnrow">'+btn('New collection','plus-new-collection','secondary')+btn('Edit collection','plus-edit-collection','secondary',filter==='all')+'</div>'+btn('Show collection on map','plus-saved-map','secondary',!ps.length)+(ps.length?'<div class="plus-list">'+ps.map(p=>{let i=store.places.indexOf(p);return '<div class="plus-place"><button class="plus-place-main" data-place-source="saved" data-place-index="'+i+'"><span class="place-list-icon">'+icon('bookmark')+'</span><span><strong>'+esc(p.name)+'</strong><small>'+esc(p.detail||coord(p))+'</small>'+(p.notes?'<small>'+esc(p.notes)+'</small>':'')+'</span>'+icon('right')+'</button>'+btn('Collection & notes','plus-edit-save-'+i,'secondary')+'</div>'}).join('')+'</div>':empty('No places in this collection','Save a place to get started.'))}
function editSaved(i){let p=store.places[i];if(!p)return;let cols=collectionData();showDialog('Edit saved place','<label class="field">Collection<select id="savedCollectionEdit">'+cols.map(c=>'<option value="'+esc(c.id)+'" '+((p.collection||'favourites')===c.id?'selected':'')+'>'+esc(c.symbol+' '+c.name)+'</option>').join('')+'</select></label><label class="field">Notes<textarea id="savedNotes" rows="4" maxlength="500">'+esc(p.notes||'')+'</textarea></label><button id="savedEditSubmit" class="primary">Save changes</button>');$('savedEditSubmit').onclick=()=>{p.collection=$('savedCollectionEdit').value;p.notes=$('savedNotes').value.trim();save();$('dialog').close();render()}}
function editCollection(c){showDialog(c?'Edit collection':'New collection','<label class="field">Name<input id="collectionName" maxlength="40" value="'+esc(c?.name||'')+'"></label><label class="field">Icon<select id="collectionSymbol">'+['★','◎','🍴','♧','✈','♥','☀','🏖','⌂','◆'].map(s=>'<option '+(s===c?.symbol?'selected':'')+'>'+s+'</option>').join('')+'</select></label><button id="collectionSubmit" class="primary">Save collection</button>');$('collectionSubmit').onclick=()=>{const name=$('collectionName').value.trim(),symbol=$('collectionSymbol').value;if(!name)return toast('Enter a collection name');if(c){c.name=name;c.symbol=symbol}else{const o={id:uid(),name,symbol};collectionData().push(o);plusState.collection=o.id}save();$('dialog').close();render()}}
function plusOpenPlace(source,index){let p=source==='budget'?plusState.budget[index]:source==='adventure'?adventureData().places[index]:plusState.places[index];if(p)openPlace(p)}
function plusRoundTrip(i){let p=plusState.budget[i],o=plusState.budgetOrigin;if(!p||!o)return;const s=blank('Round trip to '+p.name);s.profile=p.profile;s.theme=w.theme;s.limitKm=plusState.budgetDistance;s.points=[{...asPoint(o),name:o.name,id:uid(),stay:0},{...asPoint(p),name:p.name,id:uid(),stay:p.stay},{...asPoint(o),name:'Return to '+o.name,id:uid(),stay:0}];store.spaces.push(s);openSpace(s.id);activate('studio');calculateRoute(false)}
function geoJSONExport(){const r=selectedRoute();if(!r)return toast('Calculate a route first');download('pixelmaps-route.geojson',JSON.stringify({type:'FeatureCollection',features:[{type:'Feature',properties:{name:w.name,distance_m:r.distance,duration_s:r.duration,profile:w.profile},geometry:{type:'LineString',coordinates:r.coords.map(([lat,lng])=>[lng,lat])}},...w.points.map(p=>({type:'Feature',properties:{name:p.name,stay:p.stay},geometry:{type:'Point',coordinates:[p.lng,p.lat]}}))]},null,2),'application/geo+json')}
function plusRouteExtra(r){return '<div class="btnrow">'+btn('GeoJSON export','plus-geojson','ghost',!r)+btn('Scenic comparison','plus-scenic','secondary',!r)+'</div><div class="info-card"><h3>Route limits</h3><div class="plus-fields"><label class="field">Maximum km<input id="routeLimitKm" type="number" min="0" max="1000" value="'+(w.limitKm||0)+'"></label><label class="field">Maximum minutes<input id="routeLimitMin" type="number" min="0" max="1440" value="'+(w.limitMin||0)+'"></label></div>'+(r?'<p>'+((w.limitKm&&r.distance>w.limitKm*1000)||(w.limitMin&&r.duration>w.limitMin*60)?'Route exceeds your selected limit.':'Route is within your entered limits (where set).')+'</p>':'')+'<small>0 means no limit. Limits flag routes, not guarantees from the router.</small></div>'+btn('Elevation profile','plus-elevation','secondary',!r)+btn('Plan itinerary','plus-planner','secondary',!w.points.length)}
function plannerExtra(){return '<div class="btnrow">'+btn('Edit route stops','plus-route-edit','secondary')+btn('Share itinerary','plus-share-itinerary','secondary',!w.points.length)+'</div><a class="plus-link" href="https://hellven73.github.io/pixeltrip/" target="_blank" rel="noopener">Open PixelTrip travel planning ↗</a>'}
function shareItinerary(){let payload={n:w.name,p:w.points.map(p=>[+p.lat.toFixed(5),+p.lng.toFixed(5),p.name,p.stay,p.plannedArrival||'']),m:w.profile,t:!!w.avoidTolls,d:w.depart};const url=location.origin+location.pathname+'#itinerary='+encodeURIComponent(JSON.stringify(payload));showDialog('Share itinerary','<p>This link includes stop coordinates, names, visit durations and optional planned arrival times. Only share public places you are comfortable revealing.</p><label class="field">Itinerary link<input readonly value="'+esc(url)+'"></label><button class="primary" id="copyItinerary">Copy link</button>');$('copyItinerary').onclick=()=>copyText(url,'Itinerary link copied')}
function restoreItinerary(){if(!location.hash.startsWith('#itinerary='))return;try{const d=JSON.parse(decodeURIComponent(location.hash.slice(11)));if(!Array.isArray(d.p)||!d.p.length||d.p.length>18||d.p.some(p=>!valid({lat:p[0],lng:p[1]})))throw Error();let s=blank(String(d.n||'Shared itinerary').slice(0,80));s.profile=['foot','bike','car'].includes(d.m)?d.m:'foot';s.avoidTolls=!!d.t;s.depart=/^\d\d:\d\d$/.test(d.d)?d.d:'09:00';s.points=d.p.map(([lat,lng,name,stay,plannedArrival])=>({lat:+lat,lng:+lng,name:String(name||'Stop').slice(0,120),id:uid(),stay:clamp(Number(stay)||0,0,1440),plannedArrival:/^\d{2}:\d{2}$/.test(plannedArrival||'')?plannedArrival:''}));store.spaces.push(s);openSpace(s.id);activate('planner');history.replaceState(null,'',location.pathname+location.search);toast('Itinerary imported. Refresh journey route for travel times.')}catch{toast('Invalid itinerary link')}}
function plusContent(id){switch(id){case'discover':return discoverContent();case'golden':return goldenContent();case'budget':return budgetContent();case'adventure':return adventureContent();default:return ''}}
function plusAction(a){
 if(!a?.startsWith('plus-'))return false;
 const p=plusState;
 if(a.startsWith('plus-preset-')){p.category=a.slice(12);loadPlusDiscovery();return true}
 if(a.startsWith('plus-round-')){plusRoundTrip(+a.slice(11));return true}
 if(a.startsWith('plus-visit-')){const place=p.places[+a.slice(11)];if(place)logVisited(place);return true}
 if(a.startsWith('plus-edit-save-')){editSaved(+a.slice(15));return true}
 if(a.startsWith('plus-challenge-')){const c=adventureData().challenges[+a.slice(15)];if(c){c.done=!c.done;render()}return true}
 switch(a){
 case 'plus-city-discover':activate('discover');loadPlusDiscovery();break;
 case 'plus-origin':if(map){p.discoverToken++;p.discoverBusy=false;p.origin={...asPoint(map.getCenter()),name:'Map centre'};p.places=[];p.budget=[];p.gold=null;render()}break;
 case 'plus-discover':loadPlusDiscovery();break;
 case 'plus-list':setSheet(isMobile()?'full':'half');render();$ ('panelContent').querySelector('.plus-list')?.scrollIntoView({block:'start',behavior:'instant'});$ ('panelContent').querySelector('.plus-place-main')?.focus({preventScroll:true});break;
 case 'plus-map':showPlusPins(p.places,plusOrigin());document.querySelector('main').classList.add('collapsed');$('panelCollapse').setAttribute('aria-expanded','false');break;
 case 'plus-golden':loadGolden();break;
 case 'plus-golden-end':if(w.points.length){p.origin={...w.points.at(-1)};loadGolden()}break;
 case 'plus-views':p.category='views';activate('discover');loadPlusDiscovery();break;
 case 'plus-budget':loadBudget();break;
 case 'plus-adventure-map':if(adventureData().places.length)showPlusPins(adventureData().places,adventureData().places[0]);break;
 case 'plus-log-walk':{let r=selectedRoute();if(!r||w.profile!=='foot')break;confirmAction('Log completed walk','Only log this if you actually completed the route. It will save its name, distance and date, not GPS history.',()=>{adventureData().walks.push({name:w.name,distance:r.distance,date:new Date().toISOString()});render()});break}
 case 'plus-replay':activate('replay');break;
 case 'plus-new-challenge':askName('Personal challenge','Visit a local park',text=>{adventureData().challenges.push({text,done:false});render()});break;
 case 'plus-journal':showDialog('Travel journal','<label class="field">Journal entry<textarea id="journalText" maxlength="1200" rows="6"></textarea></label><button class="primary" id="journalSave">Save privately</button>');$('journalSave').onclick=()=>{let text=$('journalText').value.trim();if(text){adventureData().journal.push({text,date:new Date().toISOString()});$('dialog').close();render()}};break;
 case 'plus-delete-log':confirmAction('Delete adventure data','Remove visited places, walks, challenges and journal from this browser? GPS recordings are managed separately.',()=>{store.adventure={places:[],walks:[],journal:[],challenges:[]};drawSearchPlaces([]);render()});break;
 case 'plus-new-collection':editCollection(null);break;
 case 'plus-edit-collection':editCollection(collectionData().find(c=>c.id===p.collection));break;
 case 'plus-saved-map':{let ps=store.places.filter(x=>p.collection==='all'||(x.collection||'favourites')===p.collection);if(ps.length)showPlusPins(ps,ps[0]);break}
 case 'plus-geojson':geoJSONExport();break;
 case 'plus-scenic':activate('dna');rankDNA();break;
 case 'plus-elevation':activate('inspector');elevation();break;
 case 'plus-planner':activate('planner');break;
 case 'plus-route-edit':activate('studio');break;
 case 'plus-share-itinerary':shareItinerary();break;
 case 'plus-mark-visited':if(selectedPlace)logVisited(selectedPlace);break;
 default:return false;
 }return true
}
function plusChange(el){
 const p=plusState;
 switch(el.id){
 case 'plusCategory':p.category=el.value;p.discoverToken++;p.discoverBusy=false;p.places=[];p.budget=[];p.discoverMessage='';p.budgetMessage='';render();break;
 case 'plusRadius':p.radius=+el.value;p.discoverToken++;p.discoverBusy=false;p.places=[];p.discoverMessage='';render();break;
 case 'plusAccessible':p.accessible=el.checked;p.discoverToken++;p.discoverBusy=false;p.places=[];p.discoverMessage='';render();break;
 case 'plusBudgetMin':p.budgetMin=+el.value;p.budget=[];p.budgetMessage='';render();break;
 case 'plusBudgetDistance':p.budgetDistance=clamp(+el.value||10,1,100);p.budget=[];p.budgetMessage='';render();break;
 case 'plusBudgetStay':p.budgetStay=clamp(+el.value||0,0,180);p.budget=[];p.budgetMessage='';render();break;
 case 'plusCollection':p.collection=el.value;render();break;
 case 'routeLimitKm':w.limitKm=clamp(+el.value||0,0,1000);render();break;
 case 'routeLimitMin':w.limitMin=clamp(+el.value||0,0,1440);render();break;
 default:return false;
 }return true
}
function installPlus(){
 const panel=$('panelContent');let from=null;
 panel.addEventListener('dragstart',e=>{const row=e.target.closest('[data-drag-stop]');if(row){from=+row.dataset.dragStop;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(from))}});
 panel.addEventListener('dragover',e=>{if(from!==null&&e.target.closest('[data-drag-stop]'))e.preventDefault()});
 panel.addEventListener('drop',e=>{let row=e.target.closest('[data-drag-stop]');if(from===null||!row)return;e.preventDefault();let i=+row.dataset.dragStop;if(i!==from&&w.points[from]){remember();let [p]=w.points.splice(from,1);w.points.splice(i,0,p);invalidateRoute();drawRoute();render();scheduleRoute()}from=null});
 panel.addEventListener('dragend',()=>{from=null});
 initNavigationVoice();
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
 window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',()=>{if(store.appearance==='auto')render()});
 restoreItinerary();
}
