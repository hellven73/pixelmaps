'use strict';
let voiceUtterance=null;
function voicePrefs(){return {id:'auto',rate:.94,volume:1,online:false,...store.navigationVoice}}
function voiceQuality(v){
 const n=(v.name||'').toLowerCase(),lang=(v.lang||'').toLowerCase().replace('_','-');
 return (/natural|premium|enhanced|neural|high quality|studio/.test(n)?100:0)+(/google|microsoft|samantha|karen|daniel|moira|serena|alex/.test(n)?28:0)+(lang==='en-au'?24:lang==='en-gb'?12:lang==='en-us'?10:0)+(v.localService?12:0)+(v.default?3:0)-(/compact|espeak|robot|basic/.test(n)?45:0);
}
function voiceList(p=voicePrefs()){
 if(!guideSpeechAvailable())return [];
 try{return window.speechSynthesis.getVoices().filter(v=>/^en(?:[-_]|$)/i.test(v.lang)&&(v.localService||p.online)).sort((a,b)=>voiceQuality(b)-voiceQuality(a))}catch{return []}
}
function chooseNavigationVoice(p=voicePrefs()){let voices=voiceList(p);return voices.find(v=>v.voiceURI===p.id)||voices[0]||null}
function cancelNavigationVoice(){voiceUtterance=null;try{window.speechSynthesis?.cancel()}catch{}}
function playNavigationVoice(text,onStatus=()=>{}){
 if(!guideSpeechAvailable()){onStatus('Speech is unavailable in this browser.');return false}
 const p=voicePrefs(),synth=window.speechSynthesis,v=chooseNavigationVoice(p);
 if(!v&&synth.getVoices().length&&!p.online){onStatus('No offline English voice found. Choose a voice in settings.');return false}
 try{cancelNavigationVoice();const u=new SpeechSynthesisUtterance(text);u.lang=v?.lang||'en-AU';if(v)u.voice=v;u.rate=clamp(Number(p.rate)||.94,.75,1.2);u.pitch=1;u.volume=clamp(Number(p.volume??1),0,1);
 voiceUtterance=u;u.onstart=()=>{if(voiceUtterance===u)onStatus('Speaking…')};u.onend=()=>{if(voiceUtterance===u){voiceUtterance=null;onStatus('Ready')}};u.onerror=e=>{if(voiceUtterance!==u||['canceled','interrupted'].includes(e.error))return;voiceUtterance=null;onStatus('Voice could not play. Try another device voice.');};synth.speak(u);return true
 }catch{onStatus('Voice could not play. Try another device voice.');return false}
}
function voiceOptions(){
 const p=voicePrefs(),v=chooseNavigationVoice(p),vs=voiceList(p);
 return '<option value="auto" '+(p.id==='auto'||!vs.some(v=>v.voiceURI===p.id)?'selected':'')+'>Automatic'+(v?' — '+esc(v.name):' — device default')+'</option>'+vs.map(v=>'<option value="'+esc(v.voiceURI)+'" '+(p.id===v.voiceURI?'selected':'')+'>'+esc(v.name)+' · '+esc(v.lang)+(v.localService?' · device':' · online')+'</option>').join('')
}
function openVoiceSettings(){
 const p=voicePrefs();
 showDialog('Navigation voice','<div class="plus-hero compact"><span class="plus-icon">'+icon('volume')+'</span><div><h3>Clear, natural directions</h3><p>Choose your preferred installed English voice.</p></div></div><label class="field">Voice<select id="navVoiceSelect">'+voiceOptions()+'</select></label><label class="field">Speech speed <output id="navVoiceRateLabel">'+p.rate.toFixed(2)+'×</output><input id="navVoiceRate" type="range" min=".75" max="1.2" step=".01" value="'+p.rate+'"></label><label class="field">Volume <output id="navVoiceVolumeLabel">'+Math.round(p.volume*100)+'%</output><input id="navVoiceVolume" type="range" min="0" max="1" step=".05" value="'+p.volume+'"></label><button class="primary" id="navVoiceTest">'+icon('play')+' Preview voice</button><button class="secondary" id="navVoiceStop">Stop preview</button><p id="navVoiceStatus" role="status">'+(guideSpeechAvailable()?'Ready':'Speech is unavailable in this browser.')+'</p><label class="setting-row"><span><strong>Allow online device voices</strong><small>Optional. Your browser’s speech provider may receive spoken text, including road names.</small></span><input id="navVoiceOnline" type="checkbox" '+(p.online?'checked':'')+'></label><p>Automatically prefers voices labelled natural, premium or enhanced. Voice availability depends on your phone or computer. Install higher-quality English voices in your device’s text-to-speech settings if needed.</p>');
 const update=(key,value)=>{store.navigationVoice={...voicePrefs(),[key]:value};save()};
 $('navVoiceSelect').onchange=e=>update('id',e.target.value);
 $('navVoiceRate').oninput=e=>{update('rate',+e.target.value);$('navVoiceRateLabel').textContent=(+e.target.value).toFixed(2)+'×'};
 $('navVoiceVolume').oninput=e=>{update('volume',+e.target.value);$('navVoiceVolumeLabel').textContent=Math.round(+e.target.value*100)+'%'};
 $('navVoiceOnline').onchange=e=>{cancelNavigationVoice();update('online',e.target.checked);update('id','auto');$('navVoiceSelect').innerHTML=voiceOptions()};
 $('navVoiceTest').onclick=()=>playNavigationVoice('In two hundred metres, turn left onto Harbour Street. Then continue straight. You have arrived at your destination.',s=>{if($('navVoiceStatus'))$('navVoiceStatus').textContent=s});
 $('navVoiceStop').onclick=()=>{cancelNavigationVoice();$('navVoiceStatus').textContent='Preview stopped'};
 if($('navVoiceSelect'))$('navVoiceSelect').focus();
}
function initNavigationVoice(){
 if(guideSpeechAvailable()){try{window.speechSynthesis.getVoices();window.speechSynthesis.addEventListener('voiceschanged',()=>{const el=$('navVoiceSelect');if(el)el.innerHTML=voiceOptions()})}catch{}}
 $('dialog').addEventListener('close',()=>{if($('navVoiceSelect'))cancelNavigationVoice()});
}
function naturalInstruction(s){
 if(s.instruction)return String(s.instruction);
 let road=String(s.name||s.ref||'').replace(/\b(St|Rd|Ave|Blvd|Hwy|Dr|Ln|Pde|Cres|Pl)\.?$/i,(m,a)=>({st:'Street',rd:'Road',ave:'Avenue',blvd:'Boulevard',hwy:'Highway',dr:'Drive',ln:'Lane',pde:'Parade',cres:'Crescent',pl:'Place'}[a.toLowerCase()]));
 const t=s.type||'continue',m=s.modifier||'',onto=road?' onto '+road:'';
 if(t==='arrive')return 'You have reached your stop';
 if(t==='depart')return 'Head out'+(road?' along '+road:'');
 if(t.includes('roundabout')||t==='rotary'){const nth=['','first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth'];return 'At the roundabout, '+(s.exit?'take the '+(nth[s.exit]||'number '+s.exit)+' exit':'continue around')+onto}
 if(m==='uturn')return 'Make a U-turn'+onto;
 if(t==='merge')return 'Merge'+(m?' '+m:'')+onto;
 if(t==='fork')return 'Keep '+(m.includes('left')?'left':m.includes('right')?'right':'straight')+' at the fork'+onto;
 if(m.includes('slight'))return 'Bear '+(m.includes('left')?'left':'right')+onto;
 if(m.includes('sharp'))return 'Make a sharp '+(m.includes('left')?'left':'right')+' turn'+onto;
 if(m.includes('left')||m.includes('right'))return 'Turn '+(m.includes('left')?'left':'right')+onto;
 return 'Continue straight'+(road?' along '+road:'');
}
