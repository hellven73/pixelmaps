/* Safari trackpad and map lifecycle. Regular touch, drag, wheel and keyboard remain Leaflet's. */
'use strict';
window.PixelMapEngine={
 install(map,layers){
  const el=map.getContainer(),notice=document.getElementById('tileNotice'),message=document.getElementById('tileNoticeText'),retry=document.getElementById('retryTiles');
  let activeLayer=null,cycle=0,loaded=0,failed=0,tileTimer=0,resizeFrame=0;
  function hideNotice(){clearTimeout(tileTimer);notice.hidden=true}
  function showNotice(text){message.textContent=text;notice.hidden=false}
  function begin(layer){
   activeLayer=layer;const token=++cycle;loaded=failed=0;hideNotice();
   tileTimer=setTimeout(()=>{if(token===cycle&&!loaded&&map.hasLayer(layer))showNotice('Map tiles are taking longer than expected.')},8500);
  }
  for(const layer of layers){
   layer.on('add',()=>{if(activeLayer!==layer)begin(layer)});
   layer.on('loading',()=>{if(map.hasLayer(layer))begin(layer)});
   layer.on('tileload',()=>{if(layer===activeLayer){loaded++;hideNotice()}});
   layer.on('tileerror',()=>{if(layer===activeLayer)failed++});
   layer.on('load',()=>{if(layer!==activeLayer)return;hideNotice();if(failed&&!loaded)showNotice('Map tiles unavailable. Directions may still work.')});
   layer.on('remove',()=>{if(layer===activeLayer){activeLayer=null;cycle++;hideNotice()}});
  }
  retry.addEventListener('click',()=>{if(activeLayer&&map.hasLayer(activeLayer)){begin(activeLayer);activeLayer.redraw()}});
  // Resize from the actual map container, including Safari window/iframe changes and
  // restoring a tab. Do not invalidate a hidden or zero-sized canvas.
  function invalidate(){
   cancelAnimationFrame(resizeFrame);
   resizeFrame=requestAnimationFrame(()=>{if(el.clientWidth>0&&el.clientHeight>0)map.invalidateSize({pan:false,debounceMoveend:true})});
  }
  if(typeof ResizeObserver==='function')new ResizeObserver(invalidate).observe(el);
  window.addEventListener('pageshow',invalidate);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)invalidate()});
  // Desktop Safari exposes native GestureEvents for a trackpad pinch, instead
  // of the ctrl+wheel gesture supplied by Chromium. Keep it map-local; never
  // disable page zoom over other UI or interfere with mobile Leaflet pinch.
  const options={passive:false,capture:true};
  let pinch=null,gestureFrame=0,touches=0,lastPointer=null;
  el.addEventListener('mousemove',e=>{lastPointer=map.mouseEventToContainerPoint(e)},{passive:true});
  for(const type of ['touchstart','touchend','touchcancel'])el.addEventListener(type,e=>{
   touches=e.touches.length;
   if(touches>1&&pinch&&!pinch.nativeTouch){cancelAnimationFrame(gestureFrame);pinch.nativeTouch=true}
  },{passive:true,capture:true});
  const anchor=e=>{
   const rect=el.getBoundingClientRect();
   return Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom
    ?map.mouseEventToContainerPoint(e):lastPointer||map.getSize().divideBy(2);
  };
  const clampZoom=z=>Math.max(map.getMinZoom(),Math.min(map.getMaxZoom(),Math.round(z*4)/4));
  function apply(){
   if(!pinch||pinch.nativeTouch)return;
   const z=clampZoom(pinch.zoom+Math.log2(pinch.scale));
   if(Math.abs(z-map.getZoom())>=.01)map.setZoomAround(pinch.anchor,z,{animate:false});
  }
  el.addEventListener('gesturestart',e=>{
   if(e.target.closest?.('.leaflet-control,.leaflet-popup'))return;
   e.preventDefault();
   pinch={zoom:map.getZoom(),anchor:anchor(e),scale:1,nativeTouch:touches>0};
   if(!pinch.nativeTouch)map.stop();
  },options);
  document.addEventListener('gesturechange',e=>{
   if(!pinch)return;
   e.preventDefault();if(pinch.nativeTouch)return;
   if(Number.isFinite(e.scale)&&e.scale>0)pinch.scale=e.scale;
   cancelAnimationFrame(gestureFrame);gestureFrame=requestAnimationFrame(apply);
  },options);
  document.addEventListener('gestureend',e=>{
   if(!pinch)return;
   e.preventDefault();cancelAnimationFrame(gestureFrame);
   if(Number.isFinite(e.scale)&&e.scale>0)pinch.scale=e.scale;
   apply();pinch=null;
  },options);
  window.addEventListener('blur',()=>{cancelAnimationFrame(gestureFrame);pinch=null;touches=0});
  // Stop browser zoom on Chromium-style trackpad pinch, while allowing
  // Leaflet to process the wheel as normal. Ignore duplicate Safari wheel
  // events during its native desktop gesture.
  el.addEventListener('wheel',e=>{
   if(e.target.closest?.('.leaflet-popup,.leaflet-control'))return;
   if(pinch&&!pinch.nativeTouch){e.preventDefault();if(e.ctrlKey)e.stopImmediatePropagation();return}
   if(e.ctrlKey)e.preventDefault();
  },options);
  invalidate();
 }
};
