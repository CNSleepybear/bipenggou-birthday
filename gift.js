const $ = id => document.getElementById(id);
// Preserve the pristine document, before photos, view state or a WebGL canvas get added.
const pristine=window.PACKED?document.documentElement.cloneNode(true):null;
function packOffline(values){
  const text=JSON.stringify(values).replaceAll('<','\\u003c');
  pristine.querySelector('#gift-data').textContent='window.PACKED=true;window.GIFT_CONFIG='+text+';';
  return '<!doctype html>\n'+pristine.outerHTML;
}
const route=['龙王海','红石滩','磐羊湖'];
const stops=[10,31,55];
const STORAGE_KEY='bipenggou-birthday-public-v1';
const clone=x=>JSON.parse(JSON.stringify(x));
let config=clone(window.GIFT_CONFIG);
const editing=!window.PACKED||location.hash==='#edit';
if(editing){
  try{
    const saved=JSON.parse(localStorage.getItem(STORAGE_KEY));
    if(saved?.memories?.length===3){
      config={...config,...saved};
    }
  }catch{}
}
const dialog=$('memory-dialog'),album=$('album'),customizer=$('customizer');
const seen=new Set();
let phase='intro',valley,active=0,spot=0,toastTimer,flat=false;
const isTouch=matchMedia('(pointer:coarse)').matches;
function showToast(text){
  clearTimeout(toastTimer);$('toast').textContent=text;$('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,2400);
}
function download(blob,file){
  const link=document.createElement('a');
  const url=typeof blob==='string'?blob:URL.createObjectURL(blob);
  link.href=url;link.download=file;link.click();
  if(url.startsWith('blob:'))setTimeout(()=>URL.revokeObjectURL(url),4000);
}
function setPhase(name){document.body.dataset.phase=phase=name}
function greeting(){$('greeting').textContent=config.name+'，生日快乐。'}
function place(name,region){$('location').textContent=name;$('region').textContent=region}
function photo(container,index,memories=config.memories){
  const {photo,caption}=memories[index];
  const img=document.createElement(photo?'img':'div');
  if(photo){img.src=photo;img.alt=caption}
  else{img.className='illustration';img.style.setProperty('--position',index*50+'%');img.setAttribute('role','img');img.setAttribute('aria-label',route[index]+'插画')}
  container.replaceChildren(img);
}
function updateControls(){
  $('count').textContent=seen.size;
  $('count').hidden=!seen.size;
  document.querySelectorAll('#trail button').forEach((b,i)=>b.classList.toggle('visited',seen.has(i)));
}
function next(pos){
  if(seen.size===3)return null;
  const todo=stops.map((_,i)=>i).filter(i=>!seen.has(i));
  return todo.find(i=>pos<=stops[i]+2)??todo[0];
}
let lastEvent='';
function progress(pos,idx,screen,goal){
  if(phase!=='walk')return;
  const near=pos<20?0:pos<43?1:2;
  const event=[near,idx,goal,seen.size,Math.abs(pos-stops[idx])<1.8].join('/');
  if(event!==lastEvent){
    lastEvent=event;
    place(route[near],'BIPENGGOU  /  0'+(near+1));
    document.querySelectorAll('#trail button').forEach((b,i)=>b.classList.toggle('current',i===near));
    $('go').querySelector('span').textContent=goal!=null?'停下看看':idx==null?'去湖边许愿':(flat||Math.abs(pos-stops[idx])<1.8?'拆开明信片':'走向'+route[idx]);
    $('walk-help').textContent=goal!=null?'正在走向'+route[goal]+' · 拖动看风景':idx==null?'三张回忆都收好啦':flat?'第 '+(idx+1)+' 张 · '+route[idx]:isTouch?'按住箭头行走 · 拖动环顾':'滚轮或 ↑ ↓ 行走 · 拖动环顾';
    if(idx!=null)$('beacon-label').textContent=route[idx];
    $('go').querySelector('use').setAttribute('href',goal!=null?'#compass':idx==null?'#heart':'#mail');
  }
  spot=pos;
  $('beacon').hidden=!screen||goal!=null;
  if(screen)$('beacon').style.transform='translate('+screen[0]+'px,'+screen[1]+'px)';
  $('go').dataset.travel=goal==null?'':'yes';
  $('beacon').dataset.target=idx??'';
}
function openMemory(i){
  if(phase!=='walk'||dialog.open)return;
  valley?.pause();active=i;
  $('memory-number').textContent='0'+(i+1)+'   /   03   ·   '+route[i];
  $('memory-title').textContent=config.memories[i].caption;
  $('memory-note').textContent=config.memories[i].note;
  photo($('memory-view'),i);
  $('collect-memory').textContent=seen.has(i)?'回到栈道':'收下这张明信片';
  dialog.showModal();dialog.scrollTop=0;
  music.chime([523,784,988]);
}
function travel(i){
  if(phase!=='walk')return;
  if(flat||Math.abs(spot-stops[i])<1.8)openMemory(i);
  else valley.go(i);
}
function refresh(){lastEvent='';progress(spot,next(spot),null,null);updateControls()}
$('collect-memory').onclick=()=>{dialog.close();if(phase==='walk'){seen.add(active);refresh();music.chime([784,1046])}};
$('memory-close').onclick=()=>dialog.close();
$('beacon').onclick=()=>travel(Number($('beacon').dataset.target));
$('go').onclick=()=>{
  if($('go').dataset.travel){valley.pause();refresh()}
  else if(seen.size===3)wish();
  else travel(next(spot));
};
document.querySelectorAll('#trail button').forEach((b,i)=>b.onclick=()=>travel(i));
function drawMap(){
  const canvas=$('map');
  canvas.hidden=flat;if(flat)return;
  const ink=canvas.getContext('2d');
  const w=920,h=250;
  ink.clearRect(0,0,w,h);
  ink.fillStyle='#a9d9d3';ink.fillRect(0,0,w,h);
  for(let x=0;x<w;x+=4){
    for(let y=0;y<h;y+=4){
      const ground=valley.terrain((y-123)/9,(x-36)/14);
      ink.fillStyle=ground>.8?'#a7b976':ground>.25?'#c2c782':ground>0?'#e8cf92':ground>-.29?'#d0e3bc':'#a9d9d3';
      ink.fillRect(x,y,4,4);
      if(ground>1&&x%44===0&&y%28===0){
        ink.fillStyle='#447354';ink.beginPath();ink.moveTo(x,y-10);ink.lineTo(x-6,y+5);ink.lineTo(x+6,y+5);ink.fill();
      }
    }
  }
  function path(end,stroke,width){
    ink.strokeStyle=stroke;ink.lineWidth=width;ink.lineCap='round';ink.beginPath();
    for(let s=0;s<end;s+=.125)ink.lineTo(36+s*14,123+9*valley.bend(s));
    ink.stroke();
  }
  path(59,'#fff4d9',11);ink.setLineDash([6,12]);path(59,'#327070',5);ink.setLineDash([]);path(spot,'#b84629',5);
  ink.textAlign='center';ink.font='bold 30px serif';
  stops.forEach((s,i)=>{
    const x=36+14*s,y=123+9*valley.bend(s);
    ink.beginPath();ink.arc(x,y,13,0,Math.PI*2);
    ink.fillStyle=seen.has(i)?'#c14e29':'#14535a';ink.fill();
    ink.strokeStyle='#fff3cd';ink.lineWidth=4;ink.stroke();
    const label=y<120?y+55:y-34;
    ink.strokeStyle='#fff6df';ink.lineWidth=7;ink.strokeText(route[i],x,label);
    ink.fillStyle='#194a49';ink.fillText(route[i],x,label);
  });
  ink.fillStyle='#cb341a';ink.strokeStyle='#fff9e6';ink.lineWidth=6;
  ink.font='bold 48px Georgia';const x=36+14*spot,y=132+9*valley.bend(spot);
  ink.strokeText('♥',x,y);ink.fillText('♥',x,y);
}
$('map').onclick=e=>{
  const r=e.target.getBoundingClientRect(),pos=((e.clientX-r.left)/r.width*920-36)/14;
  const nearest=stops.reduce((best,s,i)=>Math.abs(s-pos)<Math.abs(stops[best]-pos)?i:best,0);
  album.close();travel(nearest);
};
$('book-button').onclick=()=>{
  valley?.pause();$('stops').replaceChildren();
  drawMap();
  route.forEach((name,i)=>{
    const button=document.createElement('button');
    button.innerHTML='<span class="scene-photo"></span><strong>'+name+'</strong><em>'+(seen.has(i)?'重读':'前往')+' →</em>';
    photo(button.firstChild,i);button.onclick=()=>{album.close();seen.has(i)?openMemory(i):travel(i)};
    $('stops').append(button);
  });
  $('instructions').textContent=flat?'收集三张明信片，到湖边许愿。':'沿栈道找到三个红信箱，收好明信片，一起去湖边许愿。'+(isTouch?'长按箭头行走，拖动环顾。点眼睛切换第一人称，点相机留念。':'方向键 / WASD 行走，Shift 加速，拖动环顾。按 C 切换视角，E 打开信箱或前往下一站，空格停步。');
  album.showModal();album.scrollTop=0;
};
$('compass-button').onclick=()=>valley?.center();
function viewButton(first){
  const b=$('view-button');
  const title=first?'双人跟随视角':'第一人称视角';
  b.title=title+' (C)';b.setAttribute('aria-label',title);
  b.querySelector('use').setAttribute('href',first?'#pair':'#eye');
}
$('view-button').onclick=()=>{
  const first=valley.toggle();viewButton(first);
  showToast(first?'第一人称 · 拖动环顾':'双人跟随视角');
};
addEventListener('keydown',e=>{
  if(phase!=='walk'||flat||e.repeat||e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]'))return;
  if(e.code==='KeyC')$('view-button').click();
  if(e.code==='KeyE')$('go').click();
  if(e.code==='Space'&&$('go').dataset.travel){e.preventDefault();valley.pause();refresh()}
});
$('camera-button').onclick=()=>{download(valley.snapshot(),'毕棚沟·'+$('location').textContent+'.jpg');showToast('这张风景收好啦')};
for(const button of document.querySelectorAll('[data-step]')){
  const dir=Number(button.dataset.step);
  button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);valley.step(dir,true)};
  button.onlostpointercapture=()=>valley.step(dir,false);
  button.onkeydown=e=>{if(['Enter',' '].includes(e.key))valley.step(dir,true)};
  button.onkeyup=button.onblur=()=>valley?.step(dir,false);
}
let soundChoice=false;
$('sound-button').onclick=()=>{soundChoice=true;music.playing?music.stop():music.start()};
const screenBtn=$('screen-button');
screenBtn.hidden=!document.fullscreenEnabled;
screenBtn.onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{showToast('请用浏览器的全屏功能')}
};
document.onfullscreenchange=()=>{
  screenBtn.querySelector('use').setAttribute('href',document.fullscreenElement?'#shrink':'#expand');
  screenBtn.setAttribute('aria-label',screenBtn.title=document.fullscreenElement?'退出全屏':'全屏');
};
document.addEventListener('visibilitychange',()=>{
  if(music.playing&&music.context){if(document.hidden)music.context.suspend();else music.context.resume()}
});
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
for(const d of [dialog,album,customizer])d.addEventListener('click',e=>{
  if(e.target===d&&!d.matches(':hover'))d.close();
});

function fall(){
  const host=$('shine');host.replaceChildren();
  const mobile=innerWidth<=innerHeight;
  for(let i=0;i<33;i++){
    const g=document.createElement('i');g.className='glint';
    const size=7+Math.random()*15;
    g.style.cssText='width:'+size+'px;height:'+size+'px;left:'+Math.random()*(mobile?48:69)+'%;top:'+((mobile?72:61)+Math.random()*(mobile?8:15))+'%;animation-delay:-'+(Math.random()*7)+'s;animation-duration:'+(2.7+Math.random()*4)+'s';
    host.append(g);
  }
  for(let i=0;i<15;i++){
    const leaf=document.createElement('i');leaf.className='leaf';
    const left=[2,38,84,74,21,62,55,94,8,49,53,93,81,67,43][i];
    leaf.style.cssText='left:'+left+'%;width:'+(i%4===0?28:10+i%9)+'px;animation-duration:'+(13+i*.92)+'s;animation-delay:-'+(i*7.39)+'s;opacity:'+(i%4===0?.95:.72);
    leaf.innerHTML='<svg viewBox="0 0 32 32" style="animation-delay:-'+i*2.1+'s"><path fill="'+['#d65421','#e88423','#e9a125'][i%3]+'" d="M15 24 6 25l2-3L0 15l5-1 1-5 6 5L14 3l3-3 2 10 3-1-1 6 9-6-2 7 4 1-10 5 3 3-8-1-3 8-1-1z"/></svg>';
    host.append(leaf);
  }
}
const begin=$('begin-button');
let loading;
function prepare(){
  if(!loading)loading=import('./valley.js').then(m=>m.createValley($('stage'),stops,{
    arrive:openMemory,next,progress,foot:()=>music.foot(),
    paused:()=>phase==='letter'||!!document.querySelector('dialog[open]')
  })).catch(err=>{console.warn('3D unavailable',err);return null});
  return loading;
}
async function start(){
  if(phase!=='intro')return;
  setPhase('loading');begin.disabled=true;
  const timeout=setTimeout(()=>showToast('正在铺好湖边的栈道…'),420);
  if(!soundChoice&&!music.playing)music.start();
  valley=await prepare();
  clearTimeout(timeout);$('toast').hidden=true;
  setPhase('walk');spot=0;
  $('world').hidden=$('walk-ui').hidden=$('book-button').hidden=false;
  flat=!valley;
  viewButton(false);$('flat').style.filter='';
  $('flat').hidden=!flat;
  $('step-controls').hidden=$('camera-button').parentElement.hidden=flat;
  refresh();
  if(flat)showToast('当前浏览器无法显示 3D，已切换为明信片模式');
  else valley.start();
  $('intro').classList.add('depart');
  setTimeout(()=>{if(phase!=='intro')$('intro').hidden=true;begin.disabled=false},830);
}
begin.onclick=start;
function home(){
  valley?.stop();seen.clear();setPhase('intro');
  $('world').hidden=$('book-button').hidden=$('letter-layer').hidden=$('wish-layer').hidden=true;
  $('intro').hidden=false;$('intro').classList.remove('depart');
  place('四川 · 理县','SICHUAN, CHINA');begin.focus();
}
$('replay-button').onclick=home;
$('home').onclick=()=>{album.close();home()};
const hold=$('wish-button');
let pressed=0,request;
function wish(){
  place('磐羊湖','BIPENGGOU  /  03');
  setPhase('wish');$('walk-ui').hidden=$('book-button').hidden=$('letter-layer').hidden=true;
  $('wish-layer').hidden=false;
  $('wish-layer').querySelector('h2').textContent='许个愿吧';
  hold.disabled=false;cancel();
  valley?.wish();
  if(flat)$('flat').style.filter='brightness(.48) saturate(.7)';
  music.chime([392,493.88,587.33,784]);
}
$('wish-again-button').onclick=wish;
function cancel(){
  if(phase!=='wish')return;
  pressed=0;cancelAnimationFrame(request);
  hold.classList.remove('holding');hold.style.setProperty('--progress',0);
  hold.querySelector('span').textContent=flat?'长按许愿':'长按吹灭蜡烛';
}
function tick(){
  if(!pressed)return;
  const f=Math.min(1,(performance.now()-pressed)/1550);
  hold.style.setProperty('--progress',f);
  if(f<1){request=requestAnimationFrame(tick);return}
  setPhase('blown');pressed=0;hold.disabled=true;
  hold.querySelector('span').textContent='愿望已收好';
  $('wish-layer').querySelector('h2').textContent='生日快乐';
  valley?.blow();music.chime([523.25,659.25,783.99,1046.5,1318.51]);
  setTimeout(letter,1850);
}
function press(e){
  if(phase!=='wish'||pressed)return;
  e.preventDefault();
  if(e.type==='pointerdown')hold.setPointerCapture(e.pointerId);
  pressed=performance.now();hold.classList.add('holding');hold.querySelector('span').textContent='默念你的愿望…';tick();
}
hold.onpointerdown=press;hold.onpointerup=hold.onpointercancel=hold.onlostpointercapture=cancel;
hold.onkeydown=e=>{if(e.key===' '||e.key==='Enter')press(e)};
hold.onkeyup=e=>{if(e.key===' '||e.key==='Enter')cancel()};
hold.oncontextmenu=e=>e.preventDefault();
addEventListener('blur',cancel);
function letter(){
  setPhase('letter');$('letter-layer').hidden=false;$('wish-layer').hidden=true;
  $('letter-title').textContent=config.name+'，生日快乐';
  $('letter-message').textContent=config.message;
  $('letter-signature').textContent='—— '+config.from;
  const first=config.memories.findIndex(m=>m.photo);
  $('letter-main-photo').replaceChildren();
  if(first!==-1)photo($('letter-main-photo'),first);
  $('strip').replaceChildren();
  config.memories.forEach((m,i)=>{
    const b=document.createElement('button');b.className='scene-photo';b.setAttribute('aria-label',m.caption);
    photo(b,i);b.onclick=()=>openLetterCard(i);$('strip').append(b);
  });
  $('letter-layer').scrollTop=0;
}
function openLetterCard(i){
  $('memory-title').textContent=config.memories[i].caption;
  $('memory-number').textContent=route[i];$('memory-note').textContent=config.memories[i].note;
  photo($('memory-view'),i);$('collect-memory').textContent='回到信里';dialog.showModal();
}
greeting();fall();
$('customize-button').hidden=!editing;
$('customize-button').onclick=()=>edit(config);
addEventListener('keydown',e=>{
  if(phase==='intro'&&e.ctrlKey&&e.shiftKey&&e.code==='KeyE'&&!customizer.open){
    e.preventDefault();edit(config);
  }
});
addEventListener('orientationchange',()=>setTimeout(fall,300));
if('requestIdleCallback'in window) requestIdleCallback(prepare,{timeout:1700});
else setTimeout(prepare,750);

class MusicBox {
  constructor() {
    this.context = null;
    this.master = null;
    this.playing = false;
    this.timer = 0;
  }
  start() {
    if (this.playing) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) { showToast("这个浏览器暂不支持音乐盒"); return; }
    try{this.context = new Audio()}catch{return}
    this.master = this.context.createGain();
    this.master.gain.value = .16;
    this.master.connect(this.context.destination);
    this.playing = true;
    this.context.resume();
    this.lastStep=0;
    this.phrase=0;
    this.schedule();
    this.timer = setInterval(() => this.schedule(), 16240);
    updateSoundButton();
  }
  stop() {
    this.playing = false;
    clearInterval(this.timer);
    if (this.context) this.context.close();
    this.context = null;
    updateSoundButton();
  }
  note(frequency, at, duration, volume) {
    if (!this.context || !this.master) return;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = "sine";
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume || .28, at + .018);
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(at);
    osc.stop(at + duration + .04);
    const harmonic = this.context.createOscillator();
    const harmonicGain = this.context.createGain();
    harmonic.type = "sine";
    harmonic.frequency.value = frequency * 2;
    harmonicGain.gain.setValueAtTime(.0001, at);
    harmonicGain.gain.exponentialRampToValueAtTime((volume || .28) * .15, at + .01);
    harmonicGain.gain.exponentialRampToValueAtTime(.0001, at + duration * .7);
    harmonic.connect(harmonicGain);
    harmonicGain.connect(this.master);
    harmonic.start(at);
    harmonic.stop(at + duration);
  }
  schedule() {
    if(!this.playing||!this.context||document.hidden)return;
    const beat=.58, start=this.context.currentTime+.09;
    const hz=m=>440*2**((m-69)/12);
    const chords=[[48,55,64],[43,55,62],[43,53,59],[48,55,64],
                  [48,55,64],[41,53,60],[43,55,62],[48,55,64]];
    const interlude=(this.phrase++%2)===1;
    chords.forEach((chord,bar)=>chord.forEach((m,i)=>{
      const at=start+(1+bar*3+i)*beat;
      this.note(hz(m),at,i?2.35:3.3,i?.093:.13);
      if(interlude&&i===1)this.note(hz(m+12),at+beat/2,2.1,.092);
    }));
    if(interlude)return;
    const melody=[[67,.68],[67,.32],[69,1],[67,1],[72,1],[71,2],
      [67,.68],[67,.32],[69,1],[67,1],[74,1],[72,2],
      [67,.68],[67,.32],[79,1],[76,1],[72,1],[71,1],[69,1],
      [77,.68],[77,.32],[76,1],[72,1],[74,1],[72,3]];
    let at=start;
    for(const [m,length] of melody){
      this.note(hz(m),at,1.12+length*beat,.205);
      at+=beat*length;
    }
  }
  foot(){
    if(!this.playing||!this.context)return;
    const now=this.context.currentTime;
    if(this.lastStep&&now-this.lastStep<.19)return;
    this.lastStep=now;
    this.note(112+Math.random()*21,now,.14,.22);
    this.note(241+Math.random()*38,now+.01,.072,.058);
  }
  chime(frequencies) {
    if (!this.playing || !this.context) return;
    const now = this.context.currentTime + .03;
    frequencies.forEach((frequency, index) => this.note(frequency, now + index * .12, 1.8, .16));
  }
}
const music = new MusicBox();
function updateSoundButton() {
  $("sound-button").setAttribute("aria-pressed", String(music.playing));
  $("sound-button").setAttribute("aria-label", $("sound-button").title = music.playing ? "关闭音乐" : "打开音乐");
}



function compressPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return reject(new Error("请选择图片文件"));
    if (file.size > 20 * 1024 * 1024) return reject(new Error("照片请小于 20MB"));
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const max = 1200;
      const scale = Math.min(1, max / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d");
      context.fillStyle = "#f5f3f0";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", .84));
    };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("无法读取这张照片")); };
    image.src = url;
  });
}


// All edits stay local. The recipient's copy ignores browser drafts.
let draft,pending=0;
const form=$('customizer-form'),status=form.querySelector('output');
function busy(change){
  pending+=change;
  for(const b of form.querySelectorAll('button'))b.disabled=pending>0;
}
function edit(values){
  draft=clone(values);status.textContent='';
  $('input-name').value=draft.name;$('input-from').value=draft.from;
  $('input-message').value=draft.message;
  $('photo-fields').replaceChildren();
  draft.memories.forEach((m,i)=>{
    const fields=document.createElement('div');
    fields.innerHTML='<label class="scene-photo"><span></span><input type="file" accept="image/*" aria-label="'+route[i]+'的照片"></label>'+
      '<div><input type="text" aria-label="'+route[i]+'的标题" maxlength="25"><input type="text" aria-label="'+route[i]+'的留言" maxlength="1000"></div>';
    const [file,title,note]=fields.querySelectorAll('input');
    const preview=fields.querySelector('span');
    photo(preview,i,draft.memories);
    title.value=m.caption;note.value=m.note;
    title.oninput=()=>m.caption=title.value;
    note.oninput=()=>m.note=note.value;
    file.onchange=async()=>{
      if(!file.files.length)return;
      busy(1);status.textContent='正在处理照片…';
      try{
        m.photo=await compressPhoto(file.files[0]);
        photo(preview,i,draft.memories);status.textContent='照片已装好，保存或导出即可。';
      }catch(e){status.textContent=e.message}
      finally{busy(-1)}
    };
    $('photo-fields').append(fields);
  });
  if(!customizer.open)customizer.showModal();
}
function sync(){
  draft.name=$('input-name').value.trim()||'亲爱的';
  draft.from=$('input-from').value.trim()||'爱你的人';
  draft.message=$('input-message').value.trim()||window.GIFT_CONFIG.message;
  draft.memories.forEach((memory,i)=>{
    memory.caption=memory.caption.trim()||route[i];
    memory.note=memory.note.trim()||window.GIFT_CONFIG.memories[i].note;
  });
}
form.onsubmit=e=>{
  e.preventDefault();if(pending)return;
  sync();config=clone(draft);greeting();
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(config));showToast('已保存在当前浏览器')}
  catch{showToast('浏览器存储空间不足，请导出礼物文件')}
  customizer.close();
};
$('reset-config').onclick=()=>{edit(window.GIFT_CONFIG);status.textContent='已恢复默认内容，保存后生效。'};
$('export-config').onclick=()=>{
  sync();download(new Blob(['window.GIFT_CONFIG = '+JSON.stringify(draft,null,2)+';\n'],{type:'text/javascript;charset=utf-8'}),'config.js');
};
$('export-gift').onclick=async()=>{
  if(!form.reportValidity())return;
  sync();busy(1);status.textContent='正在把雪山和照片装进礼物…';
  try{
    const html=pristine?packOffline(draft):await packGift(draft);
    download(new Blob([html],{type:'text/html;charset=utf-8'}),'毕棚沟·和你再走一次.html');
    status.textContent='礼物已导出。用浏览器打开下载的 HTML 就能出发。';
  }catch{status.textContent='导出失败，请从 start.bat 打开定制页再试。'}
  finally{busy(-1)}
};

