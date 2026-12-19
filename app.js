/* PixelMaps — no AI, local-first map workspace. */
'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const deg=x=>x*Math.PI/180;
const fmtKm=m=>m<1000?Math.round(m)+' m':(m/1000).toFixed(m>=100000?0:1)+' km';
const fmtTime=s=>{let m=Math.round(s/60);return m<60?m+' min':Math.floor(m/60)+'h '+(m%60?m%60+'m':'')};
const coord=p=>p.lat.toFixed(5)+', '+p.lng.toFixed(5);
const hav=(a,b)=>{const x=deg(b.lat-a.lat),y=deg(b.lng-a.lng);return 12742000*Math.asin(Math.min(1,Math.sqrt(Math.sin(x/2)**2+Math.cos(deg(a.lat))*Math.cos(deg(b.lat))*Math.sin(y/2)**2)))};
const asPoint=p=>({lat:+p.lat,lng:+p.lng});
const valid=p=>p&&Number.isFinite(+p.lat)&&Number.isFinite(+p.lng)&&Math.abs(+p.lat)<=85&&Math.abs(+p.lng)<=180;
const pointsLength=ps=>ps.slice(1).reduce((a,p,i)=>a+hav(ps[i],p),0);
const profileSpeed={foot:5,bike:17,car:45};
const rad=(origin,meters,angle)=>({lat:clamp(origin.lat+meters*Math.cos(angle)/111195,-84,84),lng:((origin.lng+meters*Math.sin(angle)/(111195*Math.cos(deg(origin.lat)))+540)%360)-180});
const SAMPLES=[{lat:-33.86114,lng:151.21098,name:'Circular Quay',id:'demo-a',stay:15},{lat:-33.85626,lng:151.20397,name:'Barangaroo Reserve',id:'demo-b',stay:30}];
const blank=(name='My workspace',seed=false)=>({id:uid(),name,points:seed?structuredClone(SAMPLES):[],profile:'foot',routes:[],selected:0,theme:'street',center:[-33.8648,151.2083],zoom:14,prefs:{speed:50,scenery:50,elevation:50,crowds:50,waterfront:50,roads:50},lens:[],lensOpacity:0.8,reachOrigins:[],reachMinutes:20,depart:'09:00',recordings:[]});
const toolDefs=[
 ['explore','', 'Explore','', 'Search for a place or explore the map.'],
 ['place','', 'Place','', ''],
 ['results','', 'Search results','', 'Select a place to view it on the map.'],
 ['tools','', 'Map tools','', 'More ways to explore and plan.'],
 ['studio','⌁','Directions','PLAN YOUR JOURNEY','Choose your starting point and destination.'],
 ['dna','≋','Route DNA','ROUTE PREFERENCES','Compare alternatives using real, available route evidence.'],
 ['lens','◉','PixelLens','EXPLORE IN LAYERS','Discover what’s around you with interactive map layers.'],
 ['reach','◎','TimeReach','REACHABILITY','See approximate reachable areas based on travel times.'],
 ['cinema','▷','Route Cinema','MAP ANIMATION','Turn your route into a cinematic map journey.'],
 ['replay','◴','Journey Replay','YOUR ADVENTURES','Record privately, then replay your journey on the map.'],
 ['detour','↪','Detour Mode','DISCOVER ALONG THE WAY','Find mapped stops and calculate how much extra time they add.'],
 ['workspaces','▥','Workspaces','MAP COLLECTIONS','Organise and save your maps locally, and compare journeys.'],
 ['planner','▤','Day Planner','TIMELINE','Schedule your stops and calculate arrival times.'],
 ['inspector','◫','Route Inspector','KNOW YOUR ROUTE','Measure route distance, elevation and mapped features.']
];
const layerDefs={
 park:{label:'Green spaces',sub:'Parks, gardens, woodland',icon:'♧',color:'#2bad74',query:'nwr["leisure"~"park|garden|nature_reserve"];nwr["landuse"~"forest|grass"];nwr["natural"="wood"];'},
 water:{label:'Waterfront',sub:'Waterways and shoreline',icon:'≈',color:'#3493d5',query:'nwr["natural"~"water|coastline"];nwr["waterway"~"river|stream|canal"];'},
 toilets:{label:'Public toilets',sub:'Mapped facilities',icon:'WC',color:'#a16de1',query:'nwr["amenity"="toilets"];'},
 fountains:{label:'Drinking water',sub:'Mapped refill points',icon:'◌',color:'#42b7d8',query:'nwr["amenity"="drinking_water"];'},
 picnic:{label:'Picnic areas',sub:'Picnic sites and tables',icon:'▤',color:'#d49341',query:'nwr["tourism"="picnic_site"];nwr["leisure"="picnic_table"];'},
 lit:{label:'Street lighting',sub:'Only paths explicitly marked lit',icon:'☼',color:'#efb94c',query:'way["highway"]["lit"="yes"];nwr["highway"="street_lamp"];'},
 access:{label:'Wheelchair access',sub:'Only explicitly tagged access',icon:'♿',color:'#508fdb',query:'nwr["wheelchair"="yes"];'},
 landmarks:{label:'Historic landmarks',sub:'Memorials, monuments, heritage',icon:'✦',color:'#e57e59',query:'nwr["historic"];'},
 food:{label:'Food stops',sub:'Cafés, restaurants, fast food',icon:'♨',color:'#e28b57',query:'nwr["amenity"~"restaurant|cafe|fast_food"];'},
 viewpoints:{label:'Lookouts',sub:'Mapped viewpoints',icon:'◇',color:'#7b78d3',query:'nwr["tourism"="viewpoint"];'},
 roads:{label:'Main roads',sub:'Primary and secondary roads',icon:'═',color:'#df7059',query:'way["highway"~"motorway|trunk|primary|secondary"];'},
 trails:{label:'Footpaths',sub:'Paths, footways and tracks',icon:'⌁',color:'#71bca1',query:'way["highway"~"footway|path|track|pedestrian"];'}
};
let store;
try {store=JSON.parse(localStorage.getItem('pixelmaps-v1')||'null')}catch{}
if(!store||!Array.isArray(store.spaces)||!store.spaces.length)store={active:null,spaces:[blank('My map')],light:true};
store.spaces=store.spaces.filter(x=>x&&typeof x.id==='string'&&typeof x.name==='string'&&Array.isArray(x.points)).map(x=>({...blank(x.name),...x,points:x.points.filter(valid)}));
if(!store.spaces.length)store.spaces=[blank('My map')];
let w=store.spaces.find(x=>x.id===store.active)||store.spaces[0];store.active=w.id;
let activeTool='explore',map,markers,routeGroup,lensGroup,reachGroup,detourGroup,replayGroup,locationGroup,studioHistory=[],studioRedo=[],lensData={},lensLoaded=[],lensRequest=0,analysisData=null,analysisKey='',elevationData=null,detours=[],reachShapes=[],recording=null,watchId=null,recTimer=null,cinema=null,compareMap=null,compareId=null,clickMode='waypoint',toastTimer=null,routeBusy=false,routeRequest=0,routeThrottle=Promise.resolve(),lastRouteCall=0,activeSearch=null,lastSearch=0,isSaving=false;
if(!store.uiV5){store.light=true;store.uiV5=true}
store.places=Array.isArray(store.places)?store.places.filter(valid).slice(0,100):[];store.recent=Array.isArray(store.recent)?store.recent.filter(valid).slice(0,12):[];
// Map-first navigation and local place collection.
const iconPaths={
 search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
 directions:'<path d="M12 2 22 12 12 22 2 12Z"/><path d="M8 16v-5h7m-3-3 3 3-3 3"/>',
 explore:'<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>',
 bookmark:'<path d="M6 4h12v17l-6-4-6 4Z"/>',
 tools:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
 folder:'<path d="M3 6h7l2 2h9v12H3Z"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
 share:'<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.7 7.6-4.4m-7.6 7 7.6 4.4"/>',
 moon:'<path d="M20 15a8.5 8.5 0 0 1-11-11 9 9 0 1 0 11 11Z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',chevron:'<path d="m7 10 5 5 5-5"/>','chevron-up':'<path d="m6 15 6-6 6 6"/>','chevron-down':'<path d="m6 9 6 6 6-6"/>',right:'<path d="m9 6 6 6-6 6"/>',back:'<path d="M19 12H5m6-6-6 6 6 6"/>',
 expand:'<path d="m6 10 6-6 6 6M12 4v16"/>',locate:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',focus:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/><circle cx="12" cy="12" r="3"/>',
 pin:'<path d="M19 9c0 5-7 11-7 11S5 14 5 9a7 7 0 1 1 14 0Z"/><circle cx="12" cy="9" r="2.4"/>',
 food:'<path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v18M16 3v10h4V3c-3 0-4 4-4 7m4 3v8"/>',
 coffee:'<path d="M4 7h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5ZM17 8h2a2 2 0 0 1 0 4h-2M3 21h17M8 2v2m5-2v2"/>',
 park:'<path d="m12 2 6 8h-3l5 7H4l5-7H6Zm0 15v5"/>',
 landmark:'<path d="m3 8 9-5 9 5H3Zm2 2v7m5-7v7m4-7v7m5-7v7M3 20h18"/>',
 shopping:'<path d="M4 8h16l1 13H3L4 8Zm4 0V6a4 4 0 0 1 8 0v2"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
 walk:'<circle cx="13" cy="4" r="2"/><path d="m11 8-2 6-3 7m5-7 4 7m-5-10-4 2-2-1m8-4 3 5h4"/>',
 bike:'<circle cx="5" cy="17" r="4"/><circle cx="19" cy="17" r="4"/><path d="m5 17 5-8 5 8H5m5-8H8m7 0h2l2 8"/>',
 car:'<path d="m4 9 2-5h12l2 5M3 10h18v8H3Zm3 8v2m12-2v2M6 13h2m8 0h2"/>',
 swap:'<path d="M8 19V5m-4 4 4-4 4 4m4-4v14m-4-4 4 4 4-4"/>',
 layers:'<path d="m12 3 10 6-10 6L2 9Zm-10 12 10 6 10-6m-20-3 10 6 10-6"/>',
 route:'<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6"/>',
 sliders:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/>',
 play:'<path d="m8 5 12 7-12 7V5Z"/>',
 replay:'<path d="M20 12a8 8 0 1 1-2.8-6M20 3v6h-6"/><path d="M12 8v5l3 2"/>',
 detour:'<path d="M4 19v-4a5 5 0 0 1 5-5h11m-5-5 5 5-5 5"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h3m2 0h3m-8 4h3"/>',
 chart:'<path d="M3 3v18h18M7 15l4-5 4 3 5-7"/>',check:'<path d="m5 12 4 4 10-10"/>',
 arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h1m-1 7h1m-1 7h1"/>',
 undo:'<path d="M10 6 4 12l6 6M4 12h10a5 5 0 0 1 5 5"/>',
 location:'<circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="8" stroke-dasharray="2 4"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 10v6m0-9h.01"/>'
};
function icon(name){return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+(iconPaths[name]||iconPaths.pin)+'</svg>'}
function hydrateIcons(root=document){root.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon)})}
const toolIcons={studio:'route',dna:'sliders',lens:'layers',reach:'locate',cinema:'play',replay:'replay',detour:'detour',workspaces:'folder',planner:'calendar',inspector:'chart'};
const toolShort={studio:'Draw and edit routes',dna:'Compare route styles',lens:'Map information layers',reach:'Travel-time coverage',cinema:'Animate your route',replay:'Private GPS journeys',detour:'Stops along your route',workspaces:'Organise your maps',planner:'Plan your day',inspector:'Distance and elevation'};
const navTabs=[['explore','explore','Explore'],['studio','directions','Directions'],['workspaces','bookmark','Saved'],['tools','tools','Tools']];
let selectedPlace=null,searchGroup=null,resultsForPanel=[],resultsTitle='Search results',routeTarget=null,pendingDestination=null,extraStop=false,routeInputToken=0,routeInputTimer=null,searchTimer=null,categoryQuery='',advancedOpen=false,stepOpen=false,locationIntent=false,searchMode='dropdown',dragStart=null;
const isMobile=()=>window.matchMedia('(max-width: 700px)').matches;
function setSheet(state){let m=document.querySelector('main');m.classList.remove('collapsed');m.dataset.sheet=state;$('panelExpand').setAttribute('aria-label',state==='full'?'Reduce panel':'Expand panel');$('sheetHandle').setAttribute('aria-label',state==='full'?'Reduce map panel':'Expand map panel');setTimeout(()=>map?.invalidateSize({pan:false}),260)}
function panelPadding(){const m=document.querySelector('main');let closed=m.classList.contains('collapsed');if(closed)return{left:18,bottom:24,top:120};if(isMobile())return{left:12,bottom:Math.min($('panel').getBoundingClientRect().height+16,Math.max(24,$('map').clientHeight-160)),top:116};return{left:$('panel').getBoundingClientRect().width+37,bottom:52,top:83}}
function focusPlace(p,z=16){if(!map||!valid(p))return;let pad=panelPadding(),size=map.getSize();map.setView(p,z,{animate:false});map.panBy([-Math.min(pad.left,size.x*.48)/2,Math.min(pad.bottom,size.y*.62)/2-pad.top*.1],{animate:false})}
function saveRecent(p){if(!valid(p))return;const q={...asPoint(p),name:String(p.name||'Dropped pin').slice(0,120),detail:String(p.detail||'').slice(0,240)};store.recent=[q,...store.recent.filter(x=>hav(x,q)>30||x.name!==q.name)].slice(0,12);save()}
function findSaved(p){return store.places.findIndex(x=>hav(x,p)<25&&x.name===p.name)}
function drawSearchPlaces(ps=[],highlight=null){if(!map||!searchGroup)return;searchGroup.clearLayers();ps.forEach((p,i)=>{if(!valid(p))return;let selected=highlight&&hav(p,highlight)<2,marker=L.marker(p,{icon:mapIcon(selected?'●':String(i+1),selected?'selected-place':'poi'),title:p.name||'Place'}).addTo(searchGroup);marker.on('click',()=>openPlace(p,true));if(!selected)marker.bindTooltip(esc(p.name||'Place'),{direction:'top'})})}
function openPlace(p,recordRecent=true){if(!valid(p))return;selectedPlace={...asPoint(p),name:p.name||'Dropped pin',detail:p.detail||''};if(recordRecent)saveRecent(selectedPlace);activate('place');drawSearchPlaces([selectedPlace],selectedPlace);focusPlace(selectedPlace,Math.max(16,map?.getZoom()||16));$('placeSearch').value=selectedPlace.name;$('clearSearch').hidden=false;}
function placeList(ps,source,ico='pin'){return '<div class="place-list">'+ps.map((p,i)=>'<button class="place-list-row" data-place-source="'+source+'" data-place-index="'+i+'"><span class="place-list-icon">'+icon(ico)+'</span><span class="place-list-copy"><strong>'+esc(p.name||'Dropped pin')+'</strong><small>'+esc(p.detail||coord(p))+'</small></span><span class="end-icon">'+icon('right')+'</span></button>').join('')+'</div>'}
function exploreContent(){const r=selectedRoute();return '<button class="explore-card" data-nav="studio"><span class="explore-icon">'+icon('directions')+'</span><span class="explore-text"><strong>'+(r?'View your directions':'Get directions')+'</strong><small>'+(r?esc(fmtTime(r.duration)+' · '+fmtKm(r.distance)):'Choose a destination and travel mode')+'</small></span><span class="chevron-icon">'+icon('right')+'</span></button>'+section('Explore places','<div class="quick-grid">'+[['restaurant','food','Food'],['cafe','coffee','Cafés'],['park','park','Parks'],['tourist attraction','landmark','Attractions'],['supermarket','shopping','Shopping'],['public toilet','pin','Toilets']].map(([q,i,n])=>'<button class="quick-tile" data-quick-category="'+q+'"><span class="tile-icon">'+icon(i)+'</span>'+n+'</button>').join('')+'</div>')+(store.recent.length?section('Recent places',placeList(store.recent.slice(0,5),'recent','clock')+btn('Clear recent places','clear-recent','ghost')):'')+(store.places.length?section('Saved places',placeList(store.places.slice(0,4),'saved','bookmark')):'')+section('Plan and explore','<div class="btnrow">'+btn(icon('route')+' Route Studio','nav-studio','ghost')+btn(icon('tools')+' All tools','nav-tools','ghost')+'</div>') }
function toolMenu(){return '<div class="tool-grid">'+toolDefs.filter(d=>toolIcons[d[0]]).map(([id,g,name])=>'<button class="tool-card" data-nav="'+id+'"><span class="tool-card-icon">'+icon(toolIcons[id])+'</span><strong>'+(id==='studio'?'Route Studio':esc(name))+'</strong><small>'+esc(toolShort[id])+'</small></button>').join('')+'</div>'}
function placeContent(){if(!selectedPlace)return empty('Select a place','Search or tap anywhere on the map.');let p=selectedPlace,saved=findSaved(p)>=0;return '<div class="place-detail"><span class="place-detail-icon">'+icon('pin')+'</span><p class="address">'+esc(p.detail||'Location selected on the map')+'</p><span class="coordinate">'+coord(p)+'</span></div><div class="btnrow">'+btn(icon('directions')+' Directions','place-directions','primary')+btn(icon(saved?'check':'bookmark')+(saved?' Saved':' Save'),'save-place','secondary')+'</div>'+btn(icon('plus')+' Add to current route','place-add','ghost')+btn(icon('focus')+' Centre map','place-center','ghost')+note('Place information comes from mapped search results. Opening hours and access conditions are not verified.')}
function getRouteSlots(){if(w.points.length===0)return[null,pendingDestination];if(w.points.length===1)return[w.points[0],null];return extraStop?[...w.points,null]:w.points}
function routeFields(){let slots=getRouteSlots();return '<div class="route-form"><div class="route-fields"><div class="route-field-list">'+slots.map((p,i)=>'<div class="route-field"><span class="stop-dot '+(i===0?'first':'')+'">'+icon(i===0?'location':'pin')+'</span><input data-route-input="'+i+'" aria-label="'+(i===0?'Starting point':i===slots.length-1?'Destination':'Stop '+i)+'" placeholder="'+(i===0?'Choose a starting point':i===slots.length-1?'Choose destination':'Add a stop')+'" value="'+esc(p?.name||'')+'" autocomplete="off"><button data-pick-stop="'+i+'" title="Choose on map" aria-label="Choose '+(i===0?'starting point':'stop')+' on map">'+icon('pin')+'</button>'+((p||i>1)?'<button data-clear-stop="'+i+'" aria-label="Remove '+(i===0?'starting point':'stop')+'" title="Remove stop">'+icon('close')+'</button>':'')+'</div>').join('')+'</div><button class="swap-button" data-action="swap-stops" aria-label="Swap route start and destination" '+(w.points.length<2?'disabled':'')+'>'+icon('swap')+'</button></div><div id="routeSuggestions" class="route-suggestions" hidden></div><div class="route-field-actions"><button class="text-action" data-action="route-location">'+icon('locate')+' My location</button><button class="text-action" data-action="new-stop" '+(w.points.length<2||w.points.length>=18?'disabled':'')+'>'+icon('plus')+' Add stop</button></div></div>'}
function routeSteps(r){let ss=(r?.legs||[]).flatMap(l=>l.steps||[]);if(!ss.length)return note('Detailed manoeuvres aren’t available for this saved route. Recalculate the route to load directions.');return '<div class="route-steps">'+ss.map(s=>'<div class="route-step"><span class="step-icon">'+esc(maneuverGlyph(s))+'</span><div class="step-copy"><strong>'+esc(stepText(s))+'</strong><small>'+esc(fmtKm(s.distance||0))+'</small></div></div>').join('')+'</div>'}
function maneuverGlyph(s){let t=String(s.type||'continue'),m=String(s.modifier||'');if(t==='arrive')return '●';if(t==='depart')return '↑';if(t.includes('roundabout')||t==='rotary')return '↻';if(m.includes('left'))return '↰';if(m.includes('right'))return '↱';if(m==='uturn')return '↶';return '↑'}
function stepText(s){let t=String(s.type||'continue'),m=String(s.modifier||''),road=s.name||s.ref||'';if(t==='depart')return 'Start'+(road?' on '+road:'');if(t==='arrive')return 'Arrive at your stop';if(t.includes('roundabout')||t==='rotary')return 'At the roundabout'+(s.exit?', take exit '+s.exit:'')+(road?' onto '+road:'');if(m==='uturn')return 'Make a U-turn'+(road?' onto '+road:'');let heading=m.includes('left')?'Turn '+m:m.includes('right')?'Turn '+m:t==='merge'?'Merge':t==='fork'?'Follow the fork':'Continue';return heading+(road?' onto '+road:'')}
function studioContent(r){return modeSelector()+routeFields()+btn(routeBusy?'Finding routes…':r?'Recalculate directions':'Find directions','route','primary',w.points.length<2||routeBusy)+(r?'<div class="route-hero"><span class="route-hero-icon">'+icon(w.profile==='car'?'car':w.profile==='bike'?'bike':'walk')+'</span><div class="route-hero-copy"><strong>'+esc(fmtTime(r.duration))+'</strong><small>Estimated travel time</small></div><span class="route-hero-distance">'+esc(fmtKm(r.distance))+'</span></div>'+routeOptions()+'<div class="btnrow">'+btn(icon('list')+' Steps','toggle-steps','secondary')+btn(icon('share')+' Share','share','ghost')+'</div>'+(stepOpen?routeSteps(r):''):'')+'<details class="advanced-details" '+(advancedOpen?'open':'')+'><summary>Route Studio tools</summary><div class="advanced-inner"><div class="btnrow">'+btn('Undo','undo','ghost',!studioHistory.length)+btn('Redo','redo','ghost',!studioRedo.length)+btn('Clear','clear','ghost',!w.points.length&&!pendingDestination)+'</div>'+section('Edit stops',waypointRows())+'<div class="info-card"><h3>Loop builder</h3><label class="field">Target distance (km)<input id="loopDistance" type="number" min="1" max="50" step="0.5" value="5"></label>'+btn('Generate loop','loop','secondary',routeBusy)+'</div><div class="btnrow">'+btn('GPX export','gpx','ghost',!r)+btn('KML export','kml','ghost',!r)+'</div>'+btn('Import route','import','ghost')+'</div></details>'+note('Travel times are estimates. Check current route conditions before travelling.')}
function setRouteStop(i,p,name){if(!valid(p))return;let v={...asPoint(p),name:name||p.name||'Dropped pin',id:uid(),stay:20};remember();if(i===1&&!w.points.length){pendingDestination=v;selectedPlace=v;routeTarget=null;drawSearchPlaces([v],v);if(isMobile())setSheet('half');render();if(map)focusPlace(v,16);status('Choose a starting point');return}if(i===0&&!w.points.length&&pendingDestination){w.points=[v,pendingDestination];pendingDestination=null}else if(i<w.points.length){v.stay=w.points[i].stay||20;w.points[i]=v}else if(i===w.points.length&&w.points.length<18){w.points.push(v)}else{toast('Choose the earlier stop first');return}routeTarget=null;extraStop=false;pendingDestination=null;invalidateRoute();drawSearchPlaces([]);drawRoute();if(isMobile()&&!locationIntent)setSheet('half');render();if(map)focusPlace(v,Math.max(15,map.getZoom()));status('Stop updated')}
function startDirections(p){if(p){if(recording){toast('Stop recording before starting a new route');return}if(w.points.length||w.routes.length){let n=blank('Directions to '+String(p.name||'destination').slice(0,55));n.center=w.center.slice();n.zoom=w.zoom;n.profile=w.profile;n.theme=w.theme;store.spaces.push(n);openSpace(n.id)}pendingDestination={...asPoint(p),name:p.name||'Destination',id:uid(),stay:20};drawRoute();drawSearchPlaces([pendingDestination],pendingDestination);routeTarget=0}activate('studio');if(p)toast('Choose your starting point')}
function clearStop(i){remember();if(i===1&&!w.points.length){pendingDestination=null;drawSearchPlaces([])}else if(i===0&&w.points.length===1){w.points=[]}else if(i===0&&w.points.length===2){pendingDestination=w.points[1];w.points=[];drawSearchPlaces([pendingDestination],pendingDestination)}else if(i<w.points.length)w.points.splice(i,1);else extraStop=false;invalidateRoute();routeTarget=null;drawRoute();render()}
function placeResultsMarkup(results,route=false){return results.length?results.map((p,i)=>'<button class="search-result" '+(route?'data-route-result':'data-search-index')+'="'+i+'"><span class="result-icon">'+icon('pin')+'</span><span class="result-copy">'+esc(p.name)+'<small>'+esc(p.detail||coord(p))+'</small></span><span class="end-icon">'+icon('right')+'</span></button>').join(''):'<div class="search-message">No matching places found.</div>'}
async function photonQuery(q){let center=map?.getCenter()||{lat:-33.86,lng:151.21};let d=await getJSON('https://photon.komoot.io/api/?limit=8&q='+encodeURIComponent(q)+'&lat='+center.lat+'&lon='+center.lng);return (d.features||[]).filter(f=>f.geometry?.type==='Point').map(f=>{let p=f.properties||{};return{lat:+f.geometry.coordinates[1],lng:+f.geometry.coordinates[0],name:p.name||[p.street,p.housenumber].filter(Boolean).join(' ')||p.city||q,detail:[p.street,p.housenumber,p.city,p.state,p.country].filter(Boolean).join(', ')}}).filter(valid)}
let routeSearchCache=[];
async function searchRouteInput(el){if(!el||!document.contains(el))return;let q=el.value.trim(),i=Number(el.dataset.routeInput),box=$('routeSuggestions');if(!box)return;if(q.length<2){box.hidden=true;return}let token=++routeInputToken;routeTarget=i;box.hidden=false;box.innerHTML='<div class="search-message">Searching places…</div>';try{let wait=Math.max(0,1100-(Date.now()-lastSearch));if(wait)await new Promise(r=>setTimeout(r,wait));if(token!==routeInputToken||!document.contains(el))return;lastSearch=Date.now();let rs=await photonQuery(q);if(token!==routeInputToken||!document.contains(el)||activeTool!=='studio')return;routeSearchCache=rs;box.innerHTML=placeResultsMarkup(rs,true)}catch(e){if(token===routeInputToken&&box.isConnected)box.innerHTML='<div class="search-message">Search unavailable. Choose a stop on the map.</div>'}}
async function searchCategory(q){$('placeSearch').value=q[0].toUpperCase()+q.slice(1);$('clearSearch').hidden=false;categoryQuery=q;searchMode='panel';await searchPlaces(true)}
function savedContent(){return (store.places.length?section('Your places',placeList(store.places,'saved','bookmark')):empty('No saved places yet','Search for a place and tap Save.'))+section('Your workspaces',store.spaces.map(o=>'<div class="workspace-card '+(o.id===w.id?'active':'')+'"><span class="wp-index">'+icon('folder')+'</span><button class="workspace-main" data-open-space="'+esc(o.id)+'">'+esc(o.name)+'<small>'+o.points.length+' waypoints · '+(o.routes?.[o.selected]?fmtKm(o.routes[o.selected].distance):'No calculated route')+'</small></button><button class="mini-btn" data-rename-space="'+esc(o.id)+'" title="Rename workspace">✎</button><button class="mini-btn" data-delete-space="'+esc(o.id)+'" title="Delete workspace" '+(store.spaces.length===1?'disabled':'')+'>×</button></div>').join(''))+btn(icon('plus')+' New workspace','new-space','primary')+btn('Duplicate current workspace','duplicate','ghost')+'<details class="advanced-details"><summary>Workspace tools</summary><div class="advanced-inner"><label class="field">Compare routes<select id="compareSelect"><option value="">Select a workspace</option>'+store.spaces.filter(o=>o.id!==w.id&&o.routes?.length).map(o=>'<option value="'+esc(o.id)+'" '+(compareId===o.id?'selected':'')+'>'+esc(o.name)+'</option>').join('')+'</select></label>'+btn('Compare selected route','compare','secondary')+btn('Stop comparing','stop-compare','ghost',!compareId)+btn('Export workspace backup','backup','ghost')+btn('Import workspace backup','restore','ghost')+'</div></details>'+note('Places, routes and recordings are saved in this browser.')}
function showMapStyles(){showDialog('Map style','<div class="map-style-options">'+[['street','Street',''],['dark','Midnight','dark-preview'],['minimal','Minimal','minimal-preview']].map(([v,l,c])=>'<button class="style-choice '+(w.theme===v?'active':'')+'" data-map-style="'+v+'"><span class="style-preview '+c+'"></span>'+l+'</button>').join('')+'</div><div style="height:13px"></div><button class="secondary" id="openLens">'+icon('layers')+' Map information layers</button>');$('dialogBody').querySelectorAll('[data-map-style]').forEach(b=>b.onclick=()=>{w.theme=b.dataset.mapStyle;applyMapTheme();save();$('dialog').close()});$('openLens').onclick=()=>{$('dialog').close();activate('lens')}}

function save(){try{localStorage.setItem('pixelmaps-v1',JSON.stringify(store))}catch(e){if(!isSaving){isSaving=true;toast('Local storage is full or unavailable. Export your important routes.');setTimeout(()=>isSaving=false,5000)}}}
function status(s){$('statusText').textContent=s}
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3500)}
function hint(s){$('mapHint').hidden=false;$('mapHint').querySelector('span:nth-child(2)').textContent=s}
function selectedRoute(){return w.routes?.[w.selected]||w.routes?.[0]||null}
function modeSelector(){return '<div class="segmented" aria-label="Travel mode">'+[['car','car','Drive'],['foot','walk','Walk'],['bike','bike','Cycle']].map(([k,i,n])=>'<button class="'+(w.profile===k?'active':'')+'" data-profile="'+k+'">'+icon(i)+n+'</button>').join('')+'</div>'}
function btn(label,action,cls='secondary',disabled=false){return '<button class="'+cls+'" data-action="'+action+'"'+(disabled?' disabled':'')+'>'+label+'</button>'}
function note(s){return '<div class="note">'+s+'</div>'}
function section(title,body){return '<div class="group"><div class="section-label">'+title+'</div>'+body+'</div>'}
function metric(label,value){return '<div class="stat"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>'}
function empty(title,desc){return '<div class="empty-state"><strong>'+esc(title)+'</strong>'+esc(desc)+'</div>'}
function routeStats(r){return '<div class="stats-grid">'+metric('Distance',fmtKm(r.distance))+metric('Travel time',fmtTime(r.duration))+'</div>'}
function routeOptions(){return w.routes?.length?section('Route alternatives',w.routes.map((r,i)=>'<button data-route="'+i+'" class="route-option '+(i===w.selected?'selected':'')+'"><span><b>'+esc(i===0?'Primary route':'Alternative '+i)+'</b><small>'+fmtKm(r.distance)+' · '+fmtTime(r.duration)+'</small></span><span class="route-number">'+(i===w.selected?'SELECTED':'SELECT')+'</span></button>').join('')):''}
function waypointRows(){return '<div class="waypoints">'+(w.points.length?w.points.map((p,i)=>'<div class="waypoint"><span class="wp-index">'+String.fromCharCode(65+i)+'</span><div class="waypoint-info" data-center="'+i+'" title="Centre on waypoint"><strong>'+esc(p.name||'Waypoint '+(i+1))+'</strong><small>'+coord(p)+'</small></div><div class="waypoint-actions"><button class="mini-btn" data-rename="'+i+'" title="Rename waypoint">✎</button><button class="mini-btn" data-move="'+i+',-1" title="Move up" '+(i===0?'disabled':'')+'>↑</button><button class="mini-btn" data-move="'+i+',1" title="Move down" '+(i===w.points.length-1?'disabled':'')+'>↓</button><button class="mini-btn" data-remove="'+i+'" title="Remove waypoint">×</button></div></div>').join(''):'<div class="waypoint empty">Search a place or click on the map</div>')+'</div>'}
function renderRail(){let nav=activeTool==='studio'?'studio':activeTool==='workspaces'?'workspaces':['explore','place','results'].includes(activeTool)?'explore':'tools';$('toolRail').innerHTML=navTabs.map(([id,i,name])=>'<button data-tool="'+id+'" class="'+(nav===id?'active':'')+'" aria-label="'+name+'" aria-pressed="'+(nav===id)+'">'+icon(i)+'<span>'+name+'</span></button>').join('')}
function render(){
 $('workspaceName').textContent=w.name;document.body.classList.toggle('dark',!store.light);$('themeBtn').innerHTML=icon(store.light?'moon':'sun');renderRail();
 const d=toolDefs.find(x=>x[0]===activeTool)||toolDefs[0];$('panelTitle').textContent=activeTool==='place'&&selectedPlace?selectedPlace.name:activeTool==='results'?resultsTitle:d[2];$('panelKicker').textContent=d[3];$('panelDesc').textContent=d[4];$('panelDesc').hidden=!d[4];$('panelBack').hidden=['explore','studio','workspaces','tools'].includes(activeTool);
 const r=selectedRoute();let html='';
 switch(activeTool){
 case 'explore':html=exploreContent();break;
 case 'place':html=placeContent();break;
 case 'results':html=resultsForPanel.length?section(resultsForPanel.length+' places',placeList(resultsForPanel,'results','pin')):empty('No places to show','Search for another place or category.');break;
 case 'tools':html=toolMenu();break;
 case 'studio':html=studioContent(r);break;
 case 'dna':{
 const ds=[['speed','Speed','Relaxed','Fastest'],['scenery','Scenery','Urban','Green spaces'],['elevation','Elevation','Flat','Hilly'],['crowds','Crowds','Quiet','Busy (not measured)'],['waterfront','Waterfront','Avoid','Prioritise'],['roads','Road types','Main roads','Footpaths']];
 html=section('Routing preferences',ds.map(([key,label,a,b])=>'<div class="group"><label class="control-label" for="pref-'+key+'">'+label+'<span class="pill" id="pref-val-'+key+'">'+w.prefs[key]+'%</span></label><input id="pref-'+key+'" data-pref="'+key+'" type="range" min="0" max="100" value="'+w.prefs[key]+'" '+(key==='crowds'?'disabled title="No reliable crowd data provider configured"':'')+'><div class="range-ends"><span>'+a+'</span><span>'+b+'</span></div></div>').join(''))+
 section('Travel mode',modeSelector())+btn('Find & compare alternatives','dna','primary',w.points.length<2||routeBusy)+
 (r?routeOptions():'')+(analysisData?.ranking?section('Preference ranking',analysisData.ranking.map(x=>'<button class="route-option '+(w.selected===x.i?'selected':'')+'" data-route="'+x.i+'"><span><b>Route '+(x.i+1)+'</b><small>'+esc(x.summary)+'</small></span><span class="route-number">'+Math.round(x.score)+'/100</span></button>').join('')):'')+
 note('Route DNA ranks alternatives returned by the routing service. Greenery, waterfront and path proximity are estimated from mapped features; elevation uses sampled heights. Crowd levels are unavailable, so that preference is disabled. It does not directly alter the routing graph.');
 break}
 case 'lens':
 html=section('Map overlays',Object.entries(layerDefs).filter(([key])=>!['roads','trails'].includes(key)).map(([key,d])=>'<div class="feature-row"><span class="feature-icon" style="color:'+d.color+'">'+d.icon+'</span><div class="feature-copy"><strong>'+d.label+'</strong><small>'+d.sub+'</small></div><button class="switch '+(w.lens.includes(key)?'on':'')+'" data-layer="'+key+'" role="switch" aria-checked="'+w.lens.includes(key)+'" aria-label="'+d.label+'"></button></div>').join(''))+
 '<label class="field">Overlay opacity <input type="range" min="10" max="100" value="'+Math.round(w.lensOpacity*100)+'" id="lensOpacity"></label>'+btn('Load layers for this view','lens','primary',!w.lens.length)+btn('Clear overlays','clear-lens','ghost')+
 (lensLoaded.length?'<div class="legend">'+lensLoaded.map(k=>'<span><i style="background:'+layerDefs[k].color+'"></i>'+layerDefs[k].label+' ('+(lensData[k]?.length||0)+')</span>').join('')+'</div>':'')+note('Layer results are community-mapped and may be incomplete. Zoom to a neighbourhood, select categories, and load on demand. No live crowd or safety data.');
 break;
 case 'reach':
 html=section('Travel mode',modeSelector())+'<label class="field">Travel time <span id="reachValue">'+w.reachMinutes+' minutes</span><input type="range" id="reachMinutes" min="5" max="60" step="5" value="'+w.reachMinutes+'"></label>'+
 section('Starting locations',w.reachOrigins.length?w.reachOrigins.map((p,i)=>'<div class="waypoint"><span class="wp-index">'+(i+1)+'</span><div class="waypoint-info"><strong>'+esc(p.name||'Origin '+(i+1))+'</strong><small>'+coord(p)+'</small></div><button class="mini-btn" data-remove-origin="'+i+'" title="Remove origin">×</button></div>').join(''):empty('Choose a starting point','Click the map or search a place.'))+
 '<div class="btnrow">'+btn('Use map centre','reach-center','secondary',w.reachOrigins.length>=3)+btn('Clear','clear-reach','ghost')+'</div>'+btn('Calculate TimeReach','reach','primary',!w.reachOrigins.length||routeBusy)+
 (reachShapes.length?'<div class="info-card"><h3>'+reachShapes.length+' reachable area'+(reachShapes.length>1?'s':'')+'</h3><p>Network-sampled approximation'+(reachShapes.length>1?'; darker overlap indicates shared coverage.':' — not an exact boundary.')+'</p></div>':'')+
 note('Travel times come from the route network for sampled destinations. Polygons interpolate between those samples; they do not guarantee every location inside is reachable. Use directions to confirm.');
 break;
 case 'cinema':
 html=(r?routeStats(r):empty('Build a route first','Choose Route Studio and calculate a route.'))+'<label class="field">Playback duration<select id="cinemaDuration"><option value="12">12 seconds</option><option value="25" selected>25 seconds</option><option value="45">45 seconds</option></select></label><label class="field">Camera zoom<select id="cinemaZoom"><option value="15">City overview</option><option value="17" selected>Street flyover</option><option value="18">Close-up</option></select></label>'+
 btn('▶ Play route cinema','play-cinema','primary',!r)+btn('Stop playback','stop-cinema','ghost',!cinema)+
 '<div class="info-card"><h3>Share the experience</h3><p>Copy a share link to this route. The recipient can open it and play the same path. Only share public routes you’re comfortable disclosing.</p>'+btn('Copy route link','share','secondary',!r)+'</div>'+note('A moving route camera, not a generated video. Animation stays in your browser.');
 break;
 case 'replay':
 html='<div class="info-card"><h3>'+ (recording?'Recording in progress':'Record a new journey')+'</h3><p>GPS is optional. Your recording is saved only in this browser, and is never published automatically.</p><div class="stats-grid">'+metric('Distance',recording?fmtKm(pointsLength(recording.points)):'—')+metric('Duration',recording?fmtTime((Date.now()-recording.start)/1000):'—')+'</div>'+btn(recording?'■ Stop & save recording':'● Start private recording',recording?'stop-record':'start-record',recording?'danger':'primary')+'</div>'+
 section('Saved journeys',w.recordings?.length?w.recordings.map((o,i)=>'<div class="info-card"><h3>'+esc(o.name)+'</h3><p>'+new Date(o.start).toLocaleDateString()+' · '+fmtKm(pointsLength(o.points))+' · '+fmtTime((o.end-o.start)/1000)+'</p><div class="btnrow">'+btn('▶ Replay','replay-'+i,'secondary')+btn('GPX','record-export-'+i,'ghost')+btn('Delete','record-delete-'+i,'danger')+'</div></div>').join(''):empty('No recordings','Start a journey when you’re ready.'))+note('Recording uses your browser’s location permission and works while the page remains active. GPS can be inaccurate or pause in the background. Avoid recording or sharing sensitive locations.');
 break;
 case 'detour':
 html=(r?routeStats(r):empty('No route yet','Calculate a route in Route Studio first.'))+
 '<label class="field">Discover<select id="detourType"><option value="food">Food & cafés</option><option value="park">Parks & gardens</option><option value="viewpoints">Scenic lookouts</option><option value="landmarks">Historic landmarks</option><option value="toilets">Public toilets</option></select></label><label class="field">Maximum extra time<select id="detourMinutes"><option value="5">5 minutes</option><option value="10" selected>10 minutes</option><option value="20">20 minutes</option><option value="30">30 minutes</option></select></label>'+btn('Find detours along route','detour','primary',!r||routeBusy)+
 (detours.length?section('Matching detours',detours.map((o,i)=>'<div class="info-card"><h3>'+esc(o.name)+'</h3><p>'+fmtKm(o.distanceTo)+' from route · '+(o.extra<=0?'No extra time in calculated alternative':'+ '+fmtTime(o.extra))+'</p>'+btn('Add to journey','add-detour-'+i,'secondary')+'</div>').join('')):'')+note('Nearby mapped places are shortlisted and up to three are tested using a new route calculation. Availability, opening hours and suitability are not verified.');
 break;
 case 'workspaces':html=savedContent();break;
 case 'planner':{
 html=(r?routeStats(r):note('Calculate your route to fill travel times automatically. You can still edit stop durations.'))+
 '<label class="field">Departure time<input id="depart" type="time" value="'+esc(w.depart)+'"></label>'+section('Journey timeline',w.points.length?timeline(r):empty('No stops yet','Add waypoints in Route Studio.'))+
 btn('Refresh journey route','route','primary',w.points.length<2||routeBusy)+btn('Export itinerary','itinerary','secondary',!w.points.length)+note('Arrival times use route estimates and your visit durations. Allow extra time for real-world delays.');
 break}
 case 'inspector':{
 html=(r?routeStats(r):empty('No route selected','Calculate a route to inspect it.'))+
 btn('Inspect mapped features','inspect','primary',!r||routeBusy)+btn('Fetch elevation profile','elevation','secondary',!r||routeBusy);
 if(elevationData&&r&&elevationData.key===routeKey(r)){
 const e=elevationData;html+='<div class="info-card"><h3>Elevation profile</h3><div class="chart" aria-label="Elevation chart">'+e.h.map(h=>'<span title="'+Math.round(h)+' m" style="height:'+Math.max(4,((h-e.min)/Math.max(1,e.max-e.min))*100)+'%"></span>').join('')+'</div><div class="stats-grid">'+metric('Ascent',Math.round(e.gain)+' m')+metric('Descent',Math.round(e.loss)+' m')+metric('Lowest',Math.round(e.min)+' m')+metric('Highest',Math.round(e.max)+' m')+'</div><p>Sampled elevation estimate, not a survey.</p></div>'}
 if(analysisData?.inspected&&r&&analysisData.key===routeKey(r)){let a=analysisData.inspected;html+=section('Route context','<div class="stats-grid">'+metric('Near green space',a.park===null?'Unavailable':Math.round(a.park*100)+'%')+metric('Near water',a.water===null?'Unavailable':Math.round(a.water*100)+'%')+metric('Near footpaths',a.trails===null?'Unavailable':Math.round(a.trails*100)+'%')+metric('Near main roads',a.roads===null?'Unavailable':Math.round(a.roads*100)+'%')+metric('Mapped toilets',a.toilets??'Unavailable')+metric('Drinking water',a.fountains??'Unavailable')+'</div>')}
 html+=note('Feature percentages are independently estimated proximity to mapped features (within 100 m), not a mutually exclusive surface breakdown. Facilities counted within 150 m; incomplete mapping is not proof of absence.');break}
 }
 $('panelContent').innerHTML=html;updateSummary();save();
}
function timeline(r){
 let minutes=parseTime(w.depart),out='';
 for(let i=0;i<w.points.length;i++){let p=w.points[i];const travel=i&&r?.legs?.[i-1]?r.legs[i-1].duration/60:null;if(i&&travel!==null)minutes+=travel;else if(i)minutes=NaN;
 out+='<div class="timeline-item"><div class="time">'+formatClock(minutes)+'</div><div><strong>'+esc(p.name||'Stop '+(i+1))+'</strong><small>'+(i?(travel===null?'Travel time unavailable':fmtTime(travel*60)+' travel from previous stop'):'Departure')+'</small><label>Stay <input class="searchfield" type="number" min="0" max="1440" value="'+clamp(+p.stay||0,0,1440)+'" data-stay="'+i+'"> min</label></div></div>';minutes+=clamp(+p.stay||0,0,1440);
 }return out+'<div class="info-card"><h3>Finish: '+formatClock(minutes)+'</h3></div>';
}
function parseTime(t){let m=/^(\d{2}):(\d{2})$/.exec(t||'');return m?+m[1]*60+Number(m[2]):540}
function formatClock(m){if(!Number.isFinite(m))return '—';m=Math.round(m);let day=Math.floor(m/1440),h=Math.floor(m%1440/60),mn=m%60;return String(h).padStart(2,'0')+':'+String(mn).padStart(2,'0')+(day?' +'+day+'d':'')}
function updateSummary(){let r=selectedRoute();$('routeSummary').hidden=!r;if(r)$('routeSummary').innerHTML='<div class="summary-metric">'+esc(fmtTime(r.duration))+'<small>Travel time</small></div><div class="separator"></div><div class="summary-metric">'+esc(fmtKm(r.distance))+'<small>Distance</small></div><span class="summary-chevron">'+icon('right')+'</span>'}
function initMap(){
 if(!globalThis.L){$('mapFallback').hidden=false;status('Map engine unavailable');return}
 map=L.map('map',{zoomControl:false,preferCanvas:true,worldCopyJump:true,attributionControl:true}).setView(w.center,w.zoom);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors · <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noopener">Routing</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Fix map</a>'}).on('tileerror',()=>{status('Some map tiles unavailable')}).addTo(map);
 L.control.scale({imperial:false,position:'bottomleft'}).addTo(map);
 markers=L.layerGroup().addTo(map);routeGroup=L.layerGroup().addTo(map);lensGroup=L.layerGroup().addTo(map);reachGroup=L.layerGroup().addTo(map);detourGroup=L.layerGroup().addTo(map);replayGroup=L.layerGroup().addTo(map);locationGroup=L.layerGroup().addTo(map);searchGroup=L.layerGroup().addTo(map);
 map.on('click',e=>{if(activeTool==='reach')addOrigin(e.latlng);else if(activeTool==='studio'&&(routeTarget!==null||w.points.length<2||clickMode==='force')){let i=routeTarget!==null?routeTarget:w.points.length;setRouteStop(i,e.latlng,i===0?'Starting point':'Dropped pin');routeTarget=null;clickMode='waypoint';if(isMobile())setSheet('half')}else if(['planner','dna'].includes(activeTool)||clickMode==='force'){addPoint(e.latlng);clickMode='waypoint'}else if(activeTool==='studio'){toast('To add another stop, use Add stop.')}else{openPlace({...asPoint(e.latlng),name:'Dropped pin'},false)}});
 map.on('moveend zoomend',()=>{w.center=[map.getCenter().lat,map.getCenter().lng];w.zoom=map.getZoom();$('coordReadout').textContent=w.center[0].toFixed(4)+'°, '+w.center[1].toFixed(4)+'°';save()});
 applyMapTheme();drawRoute();drawOrigins();restoreShare();
}
function mapIcon(text,cls=''){return L.divIcon({className:'',html:'<div class="map-pin '+cls+'"><span>'+esc(text)+'</span></div>',iconSize:[31,31],iconAnchor:[15,15]})}
function drawRoute(){
 if(!map)return;markers.clearLayers();routeGroup.clearLayers();
 const r=selectedRoute();
 for(let i=0;i<w.routes.length;i++){const route=w.routes[i];if(i!==w.selected&&route.coords?.length)L.polyline(route.coords,{color:'#a7a7b6',weight:5,opacity:.55,dashArray:'7 7'}).addTo(routeGroup).on('click',()=>{w.selected=i;render();drawRoute()})}
 if(r?.coords?.length){L.polyline(r.coords,{color:'#fff',weight:10,opacity:.9,interactive:false}).addTo(routeGroup);L.polyline(r.coords,{color:'#8056ed',weight:6,opacity:.95,interactive:false,lineCap:'round',lineJoin:'round'}).addTo(routeGroup)}
 else if(w.points.length>1){L.polyline(w.points,{color:'#8e70da',weight:3,dashArray:'6 9',opacity:.7,interactive:false}).addTo(routeGroup)}
 if(compareId){const other=store.spaces.find(o=>o.id===compareId),rr=other?.routes?.[other.selected||0];if(rr?.coords?.length)L.polyline(rr.coords,{color:'#e1773b',weight:5,opacity:.9,dashArray:'8 6'}).bindTooltip(other.name,{sticky:true}).addTo(routeGroup)}
 w.points.forEach((p,i)=>{let marker=L.marker(p,{draggable:true,icon:mapIcon(String.fromCharCode(65+i),i===0?'start':i===w.points.length-1?'end':''),title:p.name||'Waypoint'}).addTo(markers);
 marker.bindPopup('<b>'+esc(p.name||'Waypoint')+'</b><br>'+esc(coord(p)));
 marker.on('dragend',e=>{remember();let q=e.target.getLatLng();p.lat=q.lat;p.lng=q.lng;p.name='Moved waypoint '+(i+1);invalidateRoute();render();drawRoute();status('Waypoint moved — recalculate route')})});
}
function drawOrigins(){if(!map)return;reachGroup.clearLayers();w.reachOrigins.forEach((p,i)=>L.marker(p,{icon:mapIcon(String(i+1),'origin')}).addTo(reachGroup).bindTooltip(p.name||'Origin '+(i+1)));reachShapes.forEach((s,i)=>L.polygon(s,{color:['#6554db','#168caa','#cf6c98'][i],fillOpacity:.25,weight:2,dashArray:'5 3'}).addTo(reachGroup).bindTooltip('Approximate reach '+(i+1)))}
function remember(){studioHistory.push(structuredClone(w.points));if(studioHistory.length>30)studioHistory.shift();studioRedo=[]}
function invalidateRoute(){routeRequest++;w.routes=[];w.selected=0;analysisData=null;elevationData=null;detours=[];if(detourGroup)detourGroup.clearLayers();stopCinema()}
function addPoint(p,name){if(w.points.length>=18)return toast('Limit: 18 waypoints per route');if(!valid(p))return;remember();w.points.push({...asPoint(p),name:name||'Waypoint '+(w.points.length+1),id:uid(),stay:20});invalidateRoute();render();drawRoute();toast('Waypoint added')}
function addOrigin(p,name){if(w.reachOrigins.length>=3)return toast('Up to three starting points');w.reachOrigins.push({...asPoint(p),name:name||'Origin '+(w.reachOrigins.length+1)});reachShapes=[];drawOrigins();render()}
function fitRoute(){if(!map)return;const r=selectedRoute();let pts=r?.coords||w.points;if(!pts.length)return toast('No route to fit');let pad=panelPadding();map.fitBounds(L.latLngBounds(pts),{paddingTopLeft:[pad.left,Math.min(pad.top,map.getSize().y*.3)],paddingBottomRight:[74,pad.bottom],maxZoom:16,animate:!window.matchMedia('(prefers-reduced-motion: reduce)').matches})}
function applyMapTheme(){let stage=document.querySelector('.map-stage');stage.classList.toggle('map-dark',w.theme==='dark');stage.classList.toggle('map-muted',w.theme==='minimal');$('mapTitle').textContent=({street:'Street map',dark:'Midnight map',minimal:'Minimal map'}[w.theme]||'Street map')}
function activate(tool){if(!toolDefs.some(d=>d[0]===tool))return;activeTool=tool;routeInputToken++;document.querySelector('main').classList.remove('collapsed');clickMode=tool==='reach'?'origin':'waypoint';if(isMobile())setSheet(tool==='explore'?'peek':['tools','workspaces','results','studio','place'].includes(tool)?'half':'half');if(tool==='reach')hint('Select up to three starting points on the map');else if(tool==='studio'){if(w.points.length<2)hint('Choose a starting point or destination');else $('mapHint').hidden=true}else if(['planner','dna'].includes(tool))hint('Click the map to add a waypoint');else $('mapHint').hidden=true;if(tool==='explore'){selectedPlace=null;routeTarget=null;drawSearchPlaces([])}render();$('panelContent').scrollTop=0;setTimeout(()=>map?.invalidateSize({pan:false}),220)}
async function getJSON(url,options={}){const c=new AbortController(),timer=setTimeout(()=>c.abort(),25000);try{let res=await fetch(url,{...options,signal:c.signal});if(!res.ok)throw new Error('Provider returned HTTP '+res.status);return await res.json()}catch(e){throw new Error(e.name==='AbortError'?'Service timed out':e.message||'Network error')}finally{clearTimeout(timer)}}
function routeFetch(path,profile=w.profile){let req=routeThrottle.then(async()=>{let delay=Math.max(0,1050-(Date.now()-lastRouteCall));if(delay)await new Promise(r=>setTimeout(r,delay));lastRouteCall=Date.now();return getJSON('https://routing.openstreetmap.de/routed-'+profile+'/'+path)});routeThrottle=req.catch(()=>{});return req}
function geoCoords(ps){return ps.map(p=>p.lng.toFixed(6)+','+p.lat.toFixed(6)).join(';')}
async function requestRoute(ps,profile,alternatives=true){let data=await routeFetch('route/v1/driving/'+geoCoords(ps)+'?overview=full&geometries=geojson&steps=true&alternatives='+(alternatives&&ps.length===2?'true':'false')+'&generate_hints=false',profile);if(data.code!=='Ok'||!data.routes?.length)throw new Error(data.message||'No route found');return data.routes.map(r=>({distance:r.distance,duration:r.duration,coords:r.geometry.coordinates.map(([lng,lat])=>[lat,lng]),legs:r.legs.map(l=>({distance:l.distance,duration:l.duration,steps:(l.steps||[]).map(s=>({distance:s.distance,name:s.name,ref:s.ref,type:s.maneuver?.type||'continue',modifier:s.maneuver?.modifier||'',exit:s.maneuver?.exit||null}))}))}))}
async function calculateRoute(alternatives=true){if(w.points.length<2){toast('Add at least two waypoints');return false}if(routeBusy)return false;let space=w.id,token=++routeRequest,ps=structuredClone(w.points),prof=w.profile;routeBusy=true;status('Requesting route…');render();
 try{let rs=await requestRoute(ps,prof,alternatives);if(w.id!==space||token!==routeRequest)return false;w.routes=rs;w.selected=0;stepOpen=false;analysisData=null;elevationData=null;detours=[];detourGroup?.clearLayers();drawRoute();fitRoute();status('Route calculated');toast('Route ready');return true}
 catch(e){status('Routing unavailable');toast('Could not calculate route: '+e.message);return false}
 finally{routeBusy=false;render()}
}
function changeProfile(p){if(!['foot','bike','car'].includes(p)||w.profile===p)return;w.profile=p;invalidateRoute();reachShapes=[];drawOrigins();drawRoute();render();status('Mode changed — calculate a new route')}
async function generateLoop(){let km=clamp(Number($('loopDistance')?.value)||5,1,50),origin=w.points[0]||map?.getCenter();if(!origin)return toast('Map not ready');if(!origin.name)origin={...asPoint(origin),name:'Loop start',id:uid(),stay:0};let radius=km*1000/5.5;remember();w.points=[{...origin},...Array.from({length:3},(_,i)=>({...rad(origin,radius,(i-1)*2*Math.PI/3),id:uid(),name:'Loop point '+(i+1),stay:0})),{...origin,id:uid(),name:'Return to '+origin.name,stay:0}];invalidateRoute();render();drawRoute();await calculateRoute(false)}
async function searchPlaces(panel=false){let q=$('placeSearch').value.trim();if(q.length<2){$('searchResults').hidden=true;return}let token=uid();activeSearch=token;let box=$('searchResults');box.hidden=panel;box.innerHTML='<div class="search-message">Searching places…</div>';if(panel){resultsForPanel=[];resultsTitle='Searching for '+q;activate('results');status('Searching places…')}try{let wait=Math.max(0,1100-(Date.now()-lastSearch));if(wait)await new Promise(r=>setTimeout(r,wait));if(activeSearch!==token)return;lastSearch=Date.now();let rs=await photonQuery(q);if(activeSearch!==token)return;searchCache=rs;if(panel){resultsForPanel=rs;resultsTitle=q;drawSearchPlaces(rs);render();status(rs.length?'Search results loaded':'No results');if(rs.length)focusPlace(rs[0],14)}else{box.innerHTML=placeResultsMarkup(rs);box.hidden=false}}
 catch(e){if(activeSearch===token){if(panel){resultsTitle='Search unavailable';render();status('Place provider unavailable')}else box.innerHTML='<div class="search-message">Search unavailable. Try again or tap the map.</div>'}}}
let searchCache=[];
function selectSearch(i){let p=searchCache[i];if(!p)return;$('searchResults').hidden=true;if(activeTool==='reach'){addOrigin(p,p.name);focusPlace(p,16);return}if(activeTool==='studio'&&routeTarget!==null){setRouteStop(routeTarget,p,p.name);$('placeSearch').value='';$('clearSearch').hidden=true;return}openPlace(p)}
const routeKey=r=>r?JSON.stringify([r.distance,r.duration,r.coords?.[0],r.coords?.at(-1),r.coords?.length]):'';
function routePoints(r){return (r.coords||[]).map(([lat,lng])=>({lat,lng}))}
function sampleLine(ps,n=48){
 if(ps.length<2)return ps;
 const cum=[0];for(let i=1;i<ps.length;i++)cum.push(cum[i-1]+hav(ps[i-1],ps[i]));
 let total=cum.at(-1),j=1;return Array.from({length:n},(_,i)=>{let d=total*i/(n-1);while(j<cum.length-1&&cum[j]<d)j++;let f=(d-cum[j-1])/Math.max(.0001,cum[j]-cum[j-1]);return{lat:ps[j-1].lat+(ps[j].lat-ps[j-1].lat)*f,lng:ps[j-1].lng+(ps[j].lng-ps[j-1].lng)*f}})
}
function boxOf(ps,pad=.005){const lat=ps.map(p=>p.lat),lng=ps.map(p=>p.lng);return {s:clamp(Math.min(...lat)-pad,-85,85),w:clamp(Math.min(...lng)-pad,-180,180),n:clamp(Math.max(...lat)+pad,-85,85),e:clamp(Math.max(...lng)+pad,-180,180)}}
function mapBox(){let b=map.getBounds();return{s:b.getSouth(),w:b.getWest(),n:b.getNorth(),e:b.getEast()}}
const bboxString=b=>[b.s,b.w,b.n,b.e].map(v=>v.toFixed(5)).join(',');
const bboxOkay=b=>b.n-b.s<=.2&&b.e-b.w<=.2&&b.n>b.s&&b.e>b.w&&Math.abs(b.w)<=180&&Math.abs(b.e)<=180;
async function queryLayers(keys,b){
 if(!bboxOkay(b))throw new Error('Area is too large. Zoom in or use a shorter route (under about 20 km across).');
 let parts=keys.flatMap(k=>layerDefs[k].query.split(';').filter(Boolean).map(s=>s+'('+bboxString(b)+');'));
 let query='[out:json][timeout:20];('+parts.join('')+');out geom 2000;';
 let url='?data='+encodeURIComponent(query),json;
 try{json=await getJSON('https://overpass.private.coffee/api/interpreter'+url)}
 catch(e){if(/HTTP (403|429)/.test(e.message))throw e;json=await getJSON('https://overpass-api.de/api/interpreter'+url)}
 if(!Array.isArray(json.elements))throw new Error('No map data response');
 if(json.remark)throw new Error('Map provider returned an incomplete or timed-out result');
 const out=Object.fromEntries(keys.map(k=>[k,[]]));
 for(let e of json.elements){if(!e.tags)continue;let geom=(e.geometry||[]).filter(validGeo).map(p=>({lat:p.lat,lng:p.lon})),p=e.type==='node'?{lat:e.lat,lng:e.lon}:geom.length?{lat:geom.reduce((sum,p)=>sum+p.lat,0)/geom.length,lng:geom.reduce((sum,p)=>sum+p.lng,0)/geom.length}:null;if(!valid(p))continue;let item={id:e.type+'/'+e.id,p,geom,tags:e.tags,name:e.tags.name||e.tags.amenity?.replaceAll('_',' ')||e.tags.leisure?.replaceAll('_',' ')||e.tags.tourism?.replaceAll('_',' ')||e.tags.historic?.replaceAll('_',' ')||'Mapped feature'};
 for(let key of keys){if(matchesLayer(key,e.tags,e.type))out[key].push(item)}
 }return out;
}
function validGeo(p){return p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)}
function matchesLayer(k,t,type){switch(k){case 'park':return /^(park|garden|nature_reserve)$/.test(t.leisure)||/^(forest|grass)$/.test(t.landuse)||t.natural==='wood';case 'water':return /^(water|coastline)$/.test(t.natural)||/^(river|stream|canal)$/.test(t.waterway);case 'toilets':return t.amenity==='toilets';case 'fountains':return t.amenity==='drinking_water';case 'picnic':return t.tourism==='picnic_site'||t.leisure==='picnic_table';case 'lit':return (type==='way'&&t.highway&&t.lit==='yes')||t.highway==='street_lamp';case 'access':return t.wheelchair==='yes';case 'landmarks':return !!t.historic;case 'food':return /^(restaurant|cafe|fast_food)$/.test(t.amenity);case 'viewpoints':return t.tourism==='viewpoint';case 'roads':return /^(motorway|trunk|primary|secondary)$/.test(t.highway);case 'trails':return /^(footway|path|track|pedestrian)$/.test(t.highway);default:return false}}
function pointInPoly(p,poly){let inPoly=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if(((a.lat>p.lat)!==(b.lat>p.lat))&&(p.lng<(b.lng-a.lng)*(p.lat-a.lat)/(b.lat-a.lat)+a.lng))inPoly=!inPoly}return inPoly}
function pointSegment(p,a,b){let scale=111195,latScale=scale*Math.cos(deg(p.lat)),ax=(a.lng-p.lng)*latScale,ay=(a.lat-p.lat)*scale,bx=(b.lng-p.lng)*latScale,by=(b.lat-p.lat)*scale,dx=bx-ax,dy=by-ay,t=clamp(-(ax*dx+ay*dy)/Math.max(1e-9,dx*dx+dy*dy),0,1);return Math.hypot(ax+t*dx,ay+t*dy)}
function pointLine(p,ps){if(ps.length===0)return Infinity;if(ps.length===1)return hav(p,ps[0]);let min=Infinity;for(let i=1;i<ps.length;i++)min=Math.min(min,pointSegment(p,ps[i-1],ps[i]));return min}
function itemDistance(p,item){let g=item.geom;if(g.length>3&&hav(g[0],g.at(-1))<2&&pointInPoly(p,g))return 0;return g.length>1?pointLine(p,g):hav(p,item.p)}
function renderLens(){if(!map)return;lensGroup.clearLayers();for(let k of w.lens){let d=layerDefs[k];for(let item of lensData[k]||[]){let g=item.geom,alpha=w.lensOpacity;if(g.length>1){let closed=g.length>3&&hav(g[0],g.at(-1))<2,style={color:d.color,weight:3,opacity:alpha,fillColor:d.color,fillOpacity:alpha*.28};let shape=closed?L.polygon(g,style):L.polyline(g,style);shape.addTo(lensGroup).bindPopup('<b>'+esc(item.name)+'</b><br>'+esc(d.label))}else L.circleMarker(item.p,{radius:6,color:'#fff',weight:1.5,fillColor:d.color,fillOpacity:alpha,opacity:alpha}).addTo(lensGroup).bindPopup('<b>'+esc(item.name)+'</b><br>'+esc(d.label))}}}
async function loadLens(){if(!map||!w.lens.length)return;const token=++lensRequest,space=w.id,keys=[...w.lens];status('Loading map layers…');try{const d=await queryLayers(keys,mapBox());if(token!==lensRequest||w.id!==space)return;lensData=d;lensLoaded=keys;renderLens();render();status('Layers loaded');toast('Mapped features loaded')}catch(e){status('Layers unavailable');toast(e.message)}}
function inspectStats(r,features){const ps=routePoints(r),samples=sampleLine(ps,Math.min(150,Math.max(20,Math.round(r.distance/50)))),out={};for(let k of ['park','water','roads','trails']){let list=features[k];out[k]=Array.isArray(list)?samples.filter(p=>list.some(item=>itemDistance(p,item)<=100)).length/samples.length:null}for(let k of ['toilets','fountains']){let list=features[k];out[k]=Array.isArray(list)?list.filter(item=>pointLine(item.p,ps)<=150).length:null}return out}
async function inspectRoute(){let r=selectedRoute();if(!r||routeBusy)return;let space=w.id,key=routeKey(r);routeBusy=true;render();status('Inspecting mapped features…');try{let features=await queryLayers(['park','water','trails','roads','toilets','fountains'],boxOf(routePoints(r)));if(w.id!==space||routeKey(selectedRoute())!==key)return;analysisData={...analysisData,key,inspected:inspectStats(r,features)};status('Inspection complete');toast('Route inspection updated')}catch(e){status('Inspection unavailable');toast(e.message)}finally{routeBusy=false;render()}}
async function fetchElevationFor(r,n=45){const points=sampleLine(routePoints(r),n);let q='latitude='+points.map(p=>p.lat.toFixed(5)).join(',')+'&longitude='+points.map(p=>p.lng.toFixed(5)).join(',');let d=await getJSON('https://api.open-meteo.com/v1/elevation?'+q);const h=(d.elevation||[]).map(Number);if(h.length!==points.length||h.some(v=>!Number.isFinite(v)))throw new Error('Elevation data incomplete');let gain=0,loss=0;for(let i=1;i<h.length;i++){let diff=h[i]-h[i-1];gain+=Math.max(0,diff);loss+=Math.max(0,-diff)}return{key:routeKey(r),h,min:Math.min(...h),max:Math.max(...h),gain,loss}}
async function elevation(){let r=selectedRoute();if(!r||routeBusy)return;routeBusy=true;render();status('Fetching elevation profile…');try{let e=await fetchElevationFor(r);if(routeKey(selectedRoute())===e.key)elevationData=e;status('Elevation ready')}catch(e){toast('Elevation unavailable: '+e.message);status('Elevation unavailable')}finally{routeBusy=false;render()}}
async function rankDNA(){
 if(!await calculateRoute(true))return;
 let space=w.id,rs=w.routes,features=null,heights=[];routeBusy=true;render();status('Comparing preferences…');
 try{features=await queryLayers(['park','water','roads','trails'],boxOf(rs.flatMap(routePoints)))}catch{}
 // One bounded elevation request across all candidate routes.
 try{let per=20,ps=rs.flatMap(r=>sampleLine(routePoints(r),per));let d=await getJSON('https://api.open-meteo.com/v1/elevation?latitude='+ps.map(p=>p.lat.toFixed(5)).join(',')+'&longitude='+ps.map(p=>p.lng.toFixed(5)).join(','));if(d.elevation?.length===ps.length&&d.elevation.every(Number.isFinite))heights=rs.map((r,i)=>d.elevation.slice(i*per,(i+1)*per).slice(1).reduce((sum,h,j)=>sum+Math.abs(h-d.elevation[i*per+j]),0)/Math.max(1,r.distance/1000))}catch{}
 if(w.id!==space||w.routes!==rs){routeBusy=false;render();return}
 let speedMin=Math.min(...rs.map(r=>r.duration)),speedMax=Math.max(...rs.map(r=>r.duration)),hillMax=Math.max(...heights,1);
 const weights=w.prefs,rank=rs.map((r,i)=>{
   let s=0,total=0,details=[];const add=(val,target,weight=1)=>{if(val===null||!Number.isFinite(val))return;s+=(1-Math.abs(val-target))*weight;total+=weight};
   add(speedMax===speedMin?.5:1-(r.duration-speedMin)/(speedMax-speedMin),weights.speed/100);details.push(fmtTime(r.duration));
   if(features){let a=inspectStats(r,features);add(a.park,weights.scenery/100);add(a.water,weights.waterfront/100);add((a.trails+(1-a.roads))/2,weights.roads/100);details.push(Math.round(a.park*100)+'% near green',Math.round(a.water*100)+'% near water')}
   if(heights.length){add(heights[i]/hillMax,weights.elevation/100);details.push(Math.round(heights[i])+' m/km elevation change')}
   return{i,score:total?s/total*100:0,summary:details.join(' · ')}
 }).sort((a,b)=>b.score-a.score);analysisData={ranking:rank};w.selected=rank[0].i;routeBusy=false;drawRoute();render();status('Alternatives ranked using available data');toast(rs.length===1?'Only one route was returned by the service':'Alternatives compared');
}
async function calculateReach(){
 if(!w.reachOrigins.length||routeBusy)return;let origins=structuredClone(w.reachOrigins),profile=w.profile,mins=w.reachMinutes,space=w.id;routeBusy=true;render();status('Sampling route network…');let shapes=[];
 try{for(let origin of origins){let base=mins/60*profileSpeed[profile]*1000;
  let candidates=[];let dirs=12,levels=[.28,.56,.83,1.08];for(let i=0;i<dirs;i++)for(let lv of levels)candidates.push(rad(origin,base*lv,i*2*Math.PI/dirs));
  let list=[origin,...candidates],dest=candidates.map((_,i)=>i+1).join(';');
  let json=await routeFetch('table/v1/driving/'+geoCoords(list)+'?sources=0&destinations='+dest+'&annotations=duration&generate_hints=false',profile);
  if(json.code!=='Ok'||!Array.isArray(json.durations?.[0])||json.durations[0].length!==candidates.length)throw new Error('Network duration matrix unavailable');
  let durs=json.durations[0],poly=[];
  for(let i=0;i<dirs;i++){let best=null;for(let j=0;j<levels.length;j++){let idx=i*levels.length+j,d=durs[idx];if(d!==null&&d<=mins*60){let snapped=json.destinations?.[idx]?.location;let p=snapped?{lat:snapped[1],lng:snapped[0]}:candidates[idx];if(hav(p,candidates[idx])<Math.max(500,base*.3))best=p}}poly.push(best||origin)}
  if(poly.filter(p=>hav(p,origin)>10).length<3)throw new Error('Too few reachable network samples for a polygon');
  shapes.push(poly);
 }
 if(w.id!==space)return;reachShapes=shapes;drawOrigins();map?.fitBounds(L.latLngBounds(shapes.flat()),{padding:[40,40]});status('Reachability calculated');toast('Network-sampled areas ready')
 }catch(e){status('TimeReach unavailable');toast(e.message)}finally{routeBusy=false;render()}
}
async function findDetours(){let r=selectedRoute();if(!r||routeBusy)return;let type=$('detourType').value,max=Number($('detourMinutes').value)*60,ps=routePoints(r),space=w.id,key=routeKey(r);routeBusy=true;render();status('Finding mapped places near route…');detours=[];detourGroup?.clearLayers();
 try{let d=await queryLayers([type],boxOf(ps,Math.min(.04,max/60*profileSpeed[w.profile]/60/111+.006)));let candidates=d[type].map(o=>({...o,distanceTo:pointLine(o.p,ps)})).filter(o=>o.distanceTo<=Math.max(300,max*profileSpeed[w.profile]/3.6/2)).sort((a,b)=>a.distanceTo-b.distanceTo).slice(0,3);
 for(let o of candidates){if(w.id!==space||routeKey(selectedRoute())!==key)return;let closest=0,md=Infinity;for(let i=1;i<w.points.length;i++){let dist=pointSegment(o.p,w.points[i-1],w.points[i]);if(dist<md){md=dist;closest=i}}let stops=structuredClone(w.points);stops.splice(closest,0,{...o.p,name:o.name,id:uid(),stay:20});if(stops.length>18)continue;try{let rr=(await requestRoute(stops,w.profile,false))[0],extra=rr.duration-r.duration;if(extra<=max)detours.push({...o,extra,stops,route:rr})}catch{}}
 if(w.id!==space||routeKey(selectedRoute())!==key)return;detours.sort((a,b)=>a.extra-b.extra);if(map)detours.forEach((o,i)=>L.marker(o.p,{icon:mapIcon('+'+(i+1),'poi')}).bindPopup('<b>'+esc(o.name)+'</b><br>'+esc(fmtTime(Math.max(0,o.extra)))+' extra travel').addTo(detourGroup));status('Detour search complete');toast(detours.length?detours.length+' suitable detour(s) found':'No tested mapped stops within your limit');
 }catch(e){status('Detour search unavailable');toast(e.message)}finally{routeBusy=false;render()}
}
function openSpace(id){if(recording){toast('Stop the current GPS recording before switching');return}stopCinema();const next=store.spaces.find(o=>o.id===id);if(!next)return;w=next;store.active=id;pendingDestination=null;extraStop=false;routeTarget=null;selectedPlace=null;drawSearchPlaces([]);routeRequest++;lensRequest++;studioHistory=[];studioRedo=[];lensData={};lensLoaded=[];reachShapes=[];detours=[];analysisData=null;elevationData=null;compareId=null;lensGroup?.clearLayers();detourGroup?.clearLayers();replayGroup?.clearLayers();map?.setView(w.center,w.zoom);drawRoute();drawOrigins();applyMapTheme();render();toast('Workspace opened')}
function showDialog(title,body){$('dialogBody').innerHTML='<h2>'+esc(title)+'</h2>'+body;const d=$('dialog');if(!d.open)d.showModal()}
function askName(title,value,callback){showDialog(title,'<label class="field">Name<input id="dialogName" maxlength="80" value="'+esc(value)+'"></label><div style="height:10px"></div><button class="primary" id="dialogConfirm">Save</button>');$('dialogName').focus();$('dialogName').select();const submit=()=>{let val=$('dialogName').value.trim();if(!val)return;$('dialog').close();callback(val)};$('dialogConfirm').onclick=submit;$('dialogName').onkeydown=e=>{if(e.key==='Enter')submit()}}
function confirmAction(title,body,callback){showDialog(title,'<p>'+esc(body)+'</p><button class="danger" id="dialogConfirm">Confirm</button>');$('dialogConfirm').onclick=()=>{$('dialog').close();callback()}}
function newSpace(){askName('New workspace','Untitled map',name=>{let s=blank(name);s.center=w.center.slice();s.zoom=w.zoom;store.spaces.push(s);openSpace(s.id);activate('studio')})}
function download(filename,data,type='text/plain'){let url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
const xml=s=>esc(s).replaceAll('&#39;','&apos;');
function exportGPX(ps,name){download('pixelmaps-route.gpx','<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="PixelMaps" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>'+xml(name)+'</name><trkseg>'+ps.map(p=>'<trkpt lat="'+p.lat.toFixed(6)+'" lon="'+p.lng.toFixed(6)+'">'+(p.time?'<time>'+new Date(p.time).toISOString()+'</time>':'')+(Number.isFinite(p.alt)?'<ele>'+p.alt+'</ele>':'')+'</trkpt>').join('')+'</trkseg></trk></gpx>','application/gpx+xml')}
function exportKML(r){download('pixelmaps-route.kml','<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>'+xml(w.name)+'</name><LineString><coordinates>'+routePoints(r).map(p=>p.lng+','+p.lat+',0').join(' ')+'</coordinates></LineString></Placemark></Document></kml>','application/vnd.google-earth.kml+xml')}
function chooseFile(accept,cb){let input=document.createElement('input');input.type='file';input.accept=accept;input.onchange=()=>{const f=input.files[0];if(f){if(f.size>5*1024*1024)return toast('File limit: 5 MB');f.text().then(s=>cb(s,f.name)).catch(e=>toast(e.message))}};input.click()}
function importRoute(){chooseFile('.gpx,.kml,.geojson,.json',(s,name)=>{try{let ps=[];
 if(/\.(geojson|json)$/i.test(name)){let j=JSON.parse(s);let g=j.type==='FeatureCollection'?j.features.find(f=>f.geometry?.type==='LineString')?.geometry:j.type==='Feature'?j.geometry:j;if(g?.type!=='LineString')throw new Error('Expected a GeoJSON LineString');ps=g.coordinates.map(([lng,lat])=>({lat:+lat,lng:+lng}))}
 else{let doc=new DOMParser().parseFromString(s,'application/xml');if(doc.querySelector('parsererror'))throw new Error('Invalid XML');if(/\.gpx$/i.test(name))ps=[...doc.querySelectorAll('trkpt,rtept')].map(n=>({lat:+n.getAttribute('lat'),lng:+n.getAttribute('lon')}));else ps=(doc.getElementsByTagNameNS('*','coordinates')[0]?.textContent||'').trim().split(/\s+/).map(v=>{let[lng,lat]=v.split(',').map(Number);return{lat,lng}})}
 if(ps.length<2||ps.length>20000||ps.some(p=>!valid(p)))throw new Error('Invalid or oversized route geometry');let stops=sampleLine(ps,Math.min(8,ps.length));remember();invalidateRoute();w.points=stops.map((p,i)=>({...p,name:'Imported point '+(i+1),id:uid(),stay:0}));let distance=pointsLength(ps);w.routes=[{distance,duration:distance/(profileSpeed[w.profile]/3.6),coords:ps.map(p=>[p.lat,p.lng]),legs:[],imported:true}];w.selected=0;render();drawRoute();fitRoute();toast('Imported track. Time is estimated from profile speed; recalculate to snap to roads.')
 }catch(e){toast('Import failed: '+e.message)}})}
function restoreBackup(){chooseFile('.json',(s)=>{try{let j=JSON.parse(s),spaces=Array.isArray(j.spaces)?j.spaces:[];if(!spaces.length||spaces.length>50)throw new Error('Invalid workspace backup');let added=[];for(let o of spaces){if(typeof o.name!=='string'||!Array.isArray(o.points)||o.points.length>18||o.points.some(p=>!valid(p)))continue;let b=blank(o.name.slice(0,80));b.points=o.points.map(p=>({...asPoint(p),name:String(p.name||'Waypoint').slice(0,120),id:uid(),stay:clamp(+p.stay||0,0,1440)}));b.profile=['foot','bike','car'].includes(o.profile)?o.profile:'foot';b.depart=/^\d\d:\d\d$/.test(o.depart)?o.depart:'09:00';if(Array.isArray(o.routes))b.routes=o.routes.filter(r=>Number.isFinite(r.distance)&&r.distance>=0&&Number.isFinite(r.duration)&&r.duration>=0&&Array.isArray(r.coords)&&r.coords.length>=2&&r.coords.length<=20000&&r.coords.every(([lat,lng])=>valid({lat,lng}))).slice(0,4).map(r=>({...r,legs:(r.legs||[]).filter(l=>Number.isFinite(l.duration)&&Number.isFinite(l.distance))}));b.selected=clamp(+o.selected||0,0,Math.max(0,b.routes.length-1));if(Array.isArray(o.center)&&valid({lat:o.center[0],lng:o.center[1]}))b.center=o.center.slice(0,2);b.zoom=clamp(+o.zoom||14,2,19);added.push(b)}if(!added.length)throw new Error('No valid workspaces in file');store.spaces.push(...added);openSpace(added[0].id);toast('Imported '+added.length+' workspace(s). GPS recordings are not imported automatically.')}catch(e){toast('Backup import failed: '+e.message)}})}
function shareRoute(){const r=selectedRoute();if(!r||w.points.length<2)return toast('Calculate a route first');const payload={n:w.name,p:w.points.map(p=>[+p.lat.toFixed(5),+p.lng.toFixed(5),p.name]),m:w.profile};const enc=btoa(unescape(encodeURIComponent(JSON.stringify(payload)))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');let url=location.href.split('#')[0]+'#route='+enc;
 showDialog('Share this route','<p>This link includes the exact coordinates and names of your waypoints. Share only routes that do not reveal private locations. The recipient can recalculate the route using the same travel mode.</p><label class="field">Route link<input id="shareURL" readonly value="'+esc(url)+'"></label><div style="height:10px"></div><button class="primary" id="copyShare">Copy link</button>');$('copyShare').onclick=async()=>{try{await navigator.clipboard.writeText(url);toast('Route link copied')}catch{$('shareURL').select();toast('Select and copy the link manually')}}}
function restoreShare(){if(!location.hash.startsWith('#route='))return;try{const raw=location.hash.slice(7).replaceAll('-','+').replaceAll('_','/'),obj=JSON.parse(decodeURIComponent(escape(atob(raw))));if(!Array.isArray(obj.p)||obj.p.length<2||obj.p.length>18||obj.p.some(([lat,lng])=>!valid({lat,lng})))throw new Error('Invalid share link');let n=blank(String(obj.n||'Shared route').slice(0,80));n.points=obj.p.map(([lat,lng,name],i)=>({lat:+lat,lng:+lng,name:String(name||'Point '+(i+1)).slice(0,120),id:uid(),stay:20}));n.profile=['foot','bike','car'].includes(obj.m)?obj.m:'foot';store.spaces.push(n);openSpace(n.id);activate('studio');fitRoute();history.replaceState(null,'',location.pathname+location.search);render();toast('Shared waypoints imported. Calculate the route to view directions.')}catch(e){toast('Could not restore shared route')}}
function stopCinema(){if(cinema){cancelAnimationFrame(cinema.raf);cinema=null;replayGroup?.clearLayers();if(map)map.stop();status('Playback stopped')}}
function animatePath(ps,duration=25,zoom=17,isReplay=false){if(!map||ps.length<2)return toast('No playable path');stopCinema();const samples=sampleLine(ps,Math.max(80,Math.min(1500,Math.ceil(duration*30))));let marker=L.marker(samples[0],{icon:mapIcon('●',isReplay?'record':'start')}).addTo(replayGroup);let trail=L.polyline([samples[0]],{color:isReplay?'#e15f82':'#7852e7',weight:7,opacity:.9}).addTo(replayGroup);map.setView(samples[0],zoom);const start=performance.now();cinema={raf:0};let lastIndex=-1;function tick(now){if(!cinema)return;let t=clamp((now-start)/(duration*1000),0,1),i=Math.min(samples.length-1,Math.floor(t*(samples.length-1)));if(i!==lastIndex){let p=samples[i];marker.setLatLng(p);trail.setLatLngs(samples.slice(0,i+1));map.panTo(p,{animate:false});lastIndex=i}if(t<1)cinema.raf=requestAnimationFrame(tick);else{cinema=null;status('Playback complete');render();toast('Journey playback complete')}}cinema.raf=requestAnimationFrame(tick);status('Playing route…');render()}
function startRecording(){if(!navigator.geolocation)return toast('Location API unavailable');showDialog('Record a private journey','<p>PixelMaps will request your location and record coordinates while this page stays active. The data stays in browser storage; it is not uploaded or shared automatically. Avoid recording sensitive locations.</p><button class="primary" id="startPrivate">Allow location & start</button>');$('startPrivate').onclick=()=>{$('dialog').close();recording={name:'Journey '+new Date().toLocaleDateString(),start:Date.now(),points:[]};watchId=navigator.geolocation.watchPosition(pos=>{if(!recording)return;let p={lat:pos.coords.latitude,lng:pos.coords.longitude,time:pos.timestamp,alt:pos.coords.altitude};if(pos.coords.accuracy>100)return;let last=recording.points.at(-1);if(!last||hav(last,p)>=5){recording.points.push(p);if(recording.points.length>=25000){stopRecording();toast('Recording saved at point limit');return}}if(map){locationGroup.clearLayers();L.circleMarker(p,{color:'#fff',weight:3,fillColor:'#e45d83',fillOpacity:1,radius:8}).addTo(locationGroup);if(recording.points.length>1)L.polyline(recording.points,{color:'#eb6485',weight:4}).addTo(locationGroup)}status('Recording GPS locally')},e=>{if(e.code===1){navigator.geolocation.clearWatch(watchId);watchId=null;recording=null;clearInterval(recTimer);render();status('Location permission denied')}toast('Location: '+e.message)},{enableHighAccuracy:true,maximumAge:3000,timeout:15000});recTimer=setInterval(()=>{if(activeTool==='replay')render()},3000);render();status('Waiting for GPS…')}}
function stopRecording(){if(!recording)return;navigator.geolocation.clearWatch(watchId);watchId=null;clearInterval(recTimer);recording.end=Date.now();if(recording.points.length>=2){w.recordings.push(recording);toast('Journey saved privately')}else toast('Not enough GPS points to save a journey');recording=null;locationGroup?.clearLayers();render();status('Recording stopped')}
function locate(asOrigin=false){if(!map||!navigator.geolocation)return toast('Location unavailable');navigator.geolocation.getCurrentPosition(pos=>{let p={lat:pos.coords.latitude,lng:pos.coords.longitude};locationGroup.clearLayers();L.circle(p,{radius:pos.coords.accuracy,fillOpacity:.12,color:'#3679dd'}).addTo(locationGroup);L.circleMarker(p,{radius:8,fillColor:'#3679dd',fillOpacity:1,color:'white',weight:3}).addTo(locationGroup);if(asOrigin){locationIntent=true;setRouteStop(0,p,'My location');locationIntent=false;toast('Starting location set. Routing uses the selected coordinates.')}else{focusPlace(p,16);toast('Location displayed on this device')}},e=>toast('Location unavailable: '+e.message),{enableHighAccuracy:false,timeout:10000,maximumAge:60000})}
function exportItinerary(){let r=selectedRoute(),m=parseTime(w.depart),lines=['PixelMaps itinerary: '+w.name,'Travel mode: '+w.profile,'Departure: '+w.depart,''];w.points.forEach((p,i)=>{let leg=i?r?.legs?.[i-1]:null;if(i)m=leg?m+leg.duration/60:NaN;lines.push(formatClock(m)+'  '+p.name+' — stay '+(+p.stay||0)+' min'+(leg?' ('+fmtTime(leg.duration)+' travel)':''));m+=+p.stay||0});lines.push('Finish: '+formatClock(m));download('pixelmaps-itinerary.txt',lines.join('\n'))}
function togglePanel(){let m=document.querySelector('main');if(m.classList.contains('collapsed'))setSheet(isMobile()?'peek':'half');else if(isMobile()&&m.dataset.sheet!=='peek')setSheet('peek');else{m.classList.add('collapsed');setTimeout(()=>map?.invalidateSize({pan:false}),150)}}
$('toolRail').addEventListener('click',e=>{let b=e.target.closest('[data-tool]');if(b)activate(b.dataset.tool)});
$('panelCollapse').onclick=togglePanel;$('mobilePanel').onclick=()=>setSheet(isMobile()?'half':'half');$('panelExpand').onclick=()=>setSheet(document.querySelector('main').dataset.sheet==='full'?'half':'full');$('panelBack').onclick=()=>activate(['place','results'].includes(activeTool)?'explore':'tools');
$('sheetHandle').addEventListener('pointerdown',e=>{dragStart={y:e.clientY,id:e.pointerId};$('sheetHandle').setPointerCapture(e.pointerId)});
$('sheetHandle').addEventListener('pointerup',e=>{if(!dragStart)return;let delta=e.clientY-dragStart.y,cur=document.querySelector('main').dataset.sheet;dragStart=null;if(Math.abs(delta)<15){setSheet(cur==='peek'?'half':cur==='half'?'full':'peek')}else if(delta<0)setSheet(cur==='peek'?'half':'full');else setSheet(cur==='full'?'half':'peek')});
$('sheetHandle').addEventListener('pointercancel',()=>{dragStart=null});
$('newWorkspace').onclick=newSpace;$('workspaceButton').onclick=()=>activate('workspaces');$('themeBtn').onclick=()=>{store.light=!store.light;render()};
$('shareTop').onclick=shareRoute;$('routeSummary').onclick=()=>activate('studio');$('quickDirections').onclick=()=>selectedPlace?startDirections(selectedPlace):activate('studio');
$('searchBtn').onclick=()=>{clearTimeout(searchTimer);searchPlaces(false)};$('placeSearch').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(searchTimer);searchPlaces(false)}else if(e.key==='Escape')$('searchResults').hidden=true});
$('placeSearch').addEventListener('input',e=>{clearTimeout(searchTimer);activeSearch=null;let q=e.target.value.trim();$('clearSearch').hidden=!q;categoryQuery='';if(q.length>=3)searchTimer=setTimeout(()=>searchPlaces(false),720);else $('searchResults').hidden=true});
$('clearSearch').onclick=()=>{clearTimeout(searchTimer);activeSearch=null;$('placeSearch').value='';$('clearSearch').hidden=true;$('searchResults').hidden=true;drawSearchPlaces([]);activate('explore');$('placeSearch').focus()};
$('searchResults').addEventListener('click',e=>{let b=e.target.closest('[data-search-index]');if(b)selectSearch(+b.dataset.searchIndex)});
$('categoryStrip').addEventListener('click',e=>{let b=e.target.closest('[data-category]');if(b){clearTimeout(searchTimer);searchCategory(b.dataset.category)}});
document.addEventListener('click',e=>{if(!e.target.closest('.searchbox'))$('searchResults').hidden=true;if(!e.target.closest('.route-form')&&$('routeSuggestions'))$('routeSuggestions').hidden=true});
$('toggleMap').onclick=showMapStyles;
$('locateBtn').onclick=()=>locate(false);$('fitBtn').onclick=()=>selectedRoute()?fitRoute():toast('Calculate a route first');$('zoomIn').onclick=()=>map?.zoomIn();$('zoomOut').onclick=()=>map?.zoomOut();$('hideHint').onclick=()=>{$('mapHint').hidden=true};$('dialogClose').onclick=()=>$('dialog').close();
$('panelContent').addEventListener('focusin',e=>{if(e.target.dataset.routeInput!==undefined){routeTarget=Number(e.target.dataset.routeInput);if(isMobile())setSheet('full')}});
$('panelContent').addEventListener('keydown',e=>{if(e.target.dataset.routeInput!==undefined&&e.key==='Enter'){e.preventDefault();clearTimeout(routeInputTimer);searchRouteInput(e.target)}});
$('panelContent').addEventListener('toggle',e=>{if(e.target.matches('.advanced-details')&&activeTool==='studio')advancedOpen=e.target.open},true);
$('panelContent').addEventListener('input',e=>{const el=e.target;if(el.dataset.routeInput!==undefined){clearTimeout(routeInputTimer);routeInputToken++;if(el.value.trim().length>=2)routeInputTimer=setTimeout(()=>searchRouteInput(el),700);else if($('routeSuggestions'))$('routeSuggestions').hidden=true;return}if(el.dataset.pref){w.prefs[el.dataset.pref]=+el.value;let val=$('pref-val-'+el.dataset.pref);if(val)val.textContent=el.value+'%';save()}else if(el.id==='lensOpacity'){w.lensOpacity=+el.value/100;renderLens();save()}else if(el.id==='reachMinutes'){w.reachMinutes=+el.value;$('reachValue').textContent=el.value+' minutes';reachShapes=[];drawOrigins();save()}});
$('panelContent').addEventListener('change',e=>{let el=e.target;if(el.dataset.stay!==undefined){let p=w.points[+el.dataset.stay];if(p){p.stay=clamp(+el.value||0,0,1440);render()}}else if(el.id==='depart'){w.depart=el.value||'09:00';render()}});
$('panelContent').addEventListener('click',async e=>{
 let b=e.target.closest('button,[data-center]');if(!b)return;
 let d=b.dataset;
 if(d.nav){activate(d.nav);return}
 if(d.quickCategory){searchCategory(d.quickCategory);return}
 if(d.placeSource){let list=d.placeSource==='recent'?store.recent.slice(0,5):d.placeSource==='saved'?store.places:resultsForPanel;let p=list[+d.placeIndex];if(p)openPlace(p);return}
 if(d.routeResult!==undefined){let p=routeSearchCache[+d.routeResult];if(p&&routeTarget!==null)setRouteStop(routeTarget,p,p.name);return}
 if(d.pickStop!==undefined){routeTarget=Number(d.pickStop);clickMode='force';hint('Tap the map to choose this stop');if(isMobile())setSheet('peek');toast('Tap the map to choose this stop');return}
 if(d.clearStop!==undefined){clearStop(Number(d.clearStop));return}
 if(d.profile){changeProfile(d.profile);return}
 if(d.center!==undefined){let p=w.points[+d.center];if(p)map?.setView(p,17);return}
 if(d.rename!==undefined){let i=+d.rename,p=w.points[i];if(p)askName('Rename waypoint',p.name,n=>{remember();p.name=n;drawRoute();render()});return}
 if(d.move){let[i,delta]=d.move.split(',').map(Number),j=i+delta;if(j>=0&&j<w.points.length){remember();[w.points[i],w.points[j]]=[w.points[j],w.points[i]];invalidateRoute();drawRoute();render()}return}
 if(d.remove!==undefined){remember();w.points.splice(+d.remove,1);invalidateRoute();drawRoute();render();return}
 if(d.route!==undefined){w.selected=+d.route;analysisData=analysisData?.ranking?{ranking:analysisData.ranking}:null;elevationData=null;detours=[];drawRoute();render();fitRoute();return}
 if(d.layer){let k=d.layer;if(w.lens.includes(k))w.lens=w.lens.filter(x=>x!==k);else w.lens.push(k);renderLens();render();return}
 if(d.removeOrigin!==undefined){w.reachOrigins.splice(+d.removeOrigin,1);reachShapes=[];drawOrigins();render();return}
 if(d.openSpace){openSpace(d.openSpace);return}
 if(d.renameSpace){let s=store.spaces.find(o=>o.id===d.renameSpace);if(s)askName('Rename workspace',s.name,n=>{s.name=n;render()});return}
 if(d.deleteSpace){if(store.spaces.length<=1)return;let s=store.spaces.find(o=>o.id===d.deleteSpace);if(!s)return;if(recording&&s.id===w.id)return toast('Stop recording first');confirmAction('Delete workspace','Delete '+s.name+' and any locally stored journeys in it?',()=>{store.spaces=store.spaces.filter(o=>o.id!==s.id);if(s.id===w.id)openSpace(store.spaces[0].id);else render();toast('Workspace deleted')});return}
 let a=d.action;if(!a)return;
 if(a.startsWith('replay-')){let o=w.recordings[+a.slice(7)];if(o)animatePath(o.points,25,17,true);return}
 if(a.startsWith('record-export-')){let o=w.recordings[+a.slice(14)];if(o)exportGPX(o.points,o.name);return}
 if(a.startsWith('record-delete-')){let i=+a.slice(14);confirmAction('Delete recording','This removes the saved GPS recording from this browser.',()=>{w.recordings.splice(i,1);render();toast('Recording deleted')});return}
 if(a.startsWith('add-detour-')){let o=detours[+a.slice(11)];if(o){remember();invalidateRoute();w.points=o.stops;w.routes=[o.route];w.selected=0;drawRoute();fitRoute();render();toast('Detour added to route')}return}
 switch(a){
 case 'nav-studio':activate('studio');break;
 case 'nav-tools':activate('tools');break;
 case 'place-directions':if(selectedPlace)startDirections(selectedPlace);break;
 case 'save-place':if(selectedPlace){let i=findSaved(selectedPlace);if(i>=0){store.places.splice(i,1);toast('Place removed from Saved')}else{if(store.places.length>=100)return toast('Saved place limit reached');store.places.unshift(structuredClone(selectedPlace));toast('Place saved on this device')}render()}break;
 case 'place-add':if(selectedPlace){addPoint(selectedPlace,selectedPlace.name);activate('studio')}break;
 case 'place-center':if(selectedPlace)focusPlace(selectedPlace,17);break;
 case 'clear-recent':store.recent=[];render();break;
 case 'swap-stops':if(w.points.length>=2){remember();w.points.reverse();invalidateRoute();drawRoute();render()}break;
 case 'route-location':locate(true);break;
 case 'new-stop':if(w.points.length<18&&w.points.length>=2){extraStop=true;routeTarget=w.points.length;render();let el=$('panelContent').querySelector('[data-route-input="'+routeTarget+'"]');el?.focus();}break;
 case 'toggle-steps':stepOpen=!stepOpen;render();break;
 case 'add-waypoint':clickMode='force';hint('Click any point on the map to add a waypoint');if(innerWidth<690)togglePanel();toast('Click map or search a place');break;
 case 'undo':if(studioHistory.length){studioRedo.push(structuredClone(w.points));w.points=studioHistory.pop();invalidateRoute();drawRoute();render()}break;
 case 'redo':if(studioRedo.length){studioHistory.push(structuredClone(w.points));w.points=studioRedo.pop();invalidateRoute();drawRoute();render()}break;
 case 'clear':remember();w.points=[];pendingDestination=null;extraStop=false;routeTarget=null;drawSearchPlaces([]);invalidateRoute();drawRoute();render();break;
 case 'route':if(isMobile()&&document.querySelector('main').dataset.sheet==='full')setSheet('half');await calculateRoute();break;
 case 'loop':await generateLoop();break;
 case 'gpx':if(selectedRoute())exportGPX(routePoints(selectedRoute()),w.name);break;
 case 'kml':if(selectedRoute())exportKML(selectedRoute());break;
 case 'import':importRoute();break;
 case 'dna':await rankDNA();break;
 case 'lens':await loadLens();break;
 case 'clear-lens':lensRequest++;w.lens=[];lensLoaded=[];lensData={};renderLens();render();break;
 case 'reach-center':if(map)addOrigin(map.getCenter(),'Map centre');break;
 case 'clear-reach':w.reachOrigins=[];reachShapes=[];drawOrigins();render();break;
 case 'reach':await calculateReach();break;
 case 'play-cinema':if(selectedRoute())animatePath(routePoints(selectedRoute()),+($('cinemaDuration')?.value||25),+($('cinemaZoom')?.value||17));break;
 case 'stop-cinema':stopCinema();render();break;
 case 'share':shareRoute();break;
 case 'start-record':startRecording();break;
 case 'stop-record':stopRecording();break;
 case 'detour':await findDetours();break;
 case 'new-space':newSpace();break;
 case 'duplicate':{let o=structuredClone(w);o.id=uid();o.name=w.name+' copy';o.recordings=[];store.spaces.push(o);openSpace(o.id);break}
 case 'compare':{let id=$('compareSelect').value;if(!id)return toast('Select a workspace with a calculated route');compareId=id;drawRoute();let other=store.spaces.find(o=>o.id===id),r=selectedRoute(),r2=other?.routes?.[other.selected];if(map&&r2)map.fitBounds(L.latLngBounds([...(r?.coords||[]),...r2.coords]),{padding:[45,45]});render();toast('Purple: current route · Orange: comparison route');break}
 case 'stop-compare':compareId=null;drawRoute();render();break;
 case 'backup':{download('pixelmaps-workspaces.json',JSON.stringify({spaces:store.spaces.map(({recordings,...rest})=>rest)},null,2),'application/json');toast('Workspace backup exported (excludes GPS recordings)');break}
 case 'restore':restoreBackup();break;
 case 'itinerary':exportItinerary();break;
 case 'inspect':await inspectRoute();break;
 case 'elevation':await elevation();break;
 }
});
document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('placeSearch').focus()}});
window.addEventListener('beforeunload',()=>{save();if(watchId!==null)navigator.geolocation.clearWatch(watchId)});
hydrateIcons();render();initMap();if(isMobile())setSheet(activeTool==='studio'?'half':'peek');
