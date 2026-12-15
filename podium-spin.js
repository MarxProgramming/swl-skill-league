/* Tap-powered 3D medals. Animation runs only while a medal is spinning. */
(()=>{'use strict';let press=null;const motion=new Map();let frame=0;
function mount(root=document.getElementById('boards')){if(!root)return;root.querySelectorAll('.overall.v3-board .v3-podium .avatar').forEach(el=>{if(el.dataset.spinMedal)return;el.dataset.spinMedal='true';
const wreath=document.createElement('span');
wreath.className='studio-medallion';
el.replaceWith(wreath);
wreath.append(el);
el.tabIndex=0;el.removeAttribute('aria-hidden');el.setAttribute('role','button');el.setAttribute('aria-label','Spin podium medal');el.title='Tap to spin · tap again for more speed';el.classList.add('spin-medal');el.dataset.rotation='-18';const initials=el.textContent;el.textContent='';for(const side of ['front','back']){const face=document.createElement('span');face.className='medal-face medal-'+side;face.textContent=side==='front'?initials:'SWL';face.setAttribute('aria-hidden','true');el.append(face);}for(let i=0;i<32;i++){const edge=document.createElement('i');edge.className='medal-rim';edge.style.setProperty('--edge-angle',`${i*11.25}deg`);edge.setAttribute('aria-hidden','true');el.append(edge);}rotate(el,-18);});}
function rotate(el,n){
  // Explicit face visibility also handles WebKit compositing inside a clipped card.
  const reverse=Math.cos(n*Math.PI/180)<0;
  if(reverse!==el.classList.contains('reverse'))el.classList.toggle('reverse',reverse);
  el.dataset.rotation=String(n);el.style.transform=`perspective(500px) rotateY(${n}deg) rotateX(-8deg)`;}
function tick(now){frame=0;for(const [el,m] of motion){if(!el.isConnected||el.closest('.ui-motion-paused')){motion.delete(el);continue;}const t=Math.min(1,Math.max(0,(now-m.start)/m.duration));rotate(el,m.from+m.distance*(1-Math.pow(1-t,3)));m.speed=m.initialSpeed*Math.pow(1-t,2);if(t===1){rotate(el,((Number(el.dataset.rotation)%360)+360)%360);motion.delete(el);}}if(motion.size)frame=requestAnimationFrame(tick);}
function spin(el,pressure=0){if(matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('no-motion')){motion.delete(el);rotate(el,Math.random()*360);return;}const old=motion.get(el),speed=Math.min(3200,(old?.speed||0)+780+Math.random()*350+Math.max(0,pressure-.5)*1800),duration=3200+Math.random()*1200;motion.set(el,{from:Number(el.dataset.rotation)||0,start:performance.now(),duration,distance:speed*(duration/1000)/3,initialSpeed:speed,speed});if(!frame)frame=requestAnimationFrame(tick);}
document.addEventListener('pointerdown',e=>{const el=e.target.closest('.spin-medal');if(!el||e.button!==0)return;press={el,id:e.pointerId,x:e.clientX,y:e.clientY,pressure:e.pressure||0,cancelled:false};},true);
document.addEventListener('pointermove',e=>{if(!press||press.id!==e.pointerId)return;press.pressure=Math.max(press.pressure,e.pressure||0);if(Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)press.cancelled=true;},true);
document.addEventListener('pointercancel',()=>{if(press)press.cancelled=true;},true);
document.addEventListener('click',e=>{const el=e.target.closest('.spin-medal');if(!el)return;e.preventDefault();e.stopImmediatePropagation();const p=press;press=null;if(!p||p.el!==el||!p.cancelled)spin(el,p?.el===el?p.pressure:0);},true);
document.addEventListener('keydown',e=>{const el=e.target.closest('.spin-medal');if(el&&['Enter',' '].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();press=null;if(!e.repeat)spin(el);}},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden){motion.clear();if(frame)cancelAnimationFrame(frame);frame=0;press=null;}});
/* The boards host is stable. Only leaderboard child changes can introduce medals. */
const boards=document.getElementById('boards');
let mountFrame=0;
if(boards)new MutationObserver(records=>{
 if(!records.some(record=>Array.from(record.addedNodes).some(node=>node.nodeType===1&&(node.matches?.('.overall.v3-board,.v3-podium,.avatar')||node.querySelector?.('.v3-podium .avatar')))))return;
 if(!mountFrame)mountFrame=requestAnimationFrame(()=>{mountFrame=0;mount(boards);});
}).observe(boards,{childList:true,subtree:true});
window.SWLPodiumSpin={mount};mount();})();
