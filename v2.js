(() => {
  'use strict';
  const DAY=86400000, esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const tools=window.SWLSquadTools;
  let directory,analytics,actions,data,directoryGroup='all',directoryComplex='',analyticsGroup='all',analyticsGymnast='all',analyticsAge='all',analyticsComparison='progress',analyticsRankCategory='overall',analyticsRankMetric='points';
  let progressRange=28,analyticsCompareGroup='';
  let analyticsSelectedIds=[],analyticsDirectorySelection='';
  const DIRECTORY_SQUAD_KEY='swl-directory-squad-v5';
  let directoryGroupChosen=false,analyticsDirectoryGroup=null;
  function rememberDirectoryGroup(group) {
    if(directoryGroup!==group){
      circuitPinned=null;resetDirectoryOrder();
      const panel=directory?.querySelector('#squadCircuit');
      if(panel){
        panel.dataset.plan='0';
        panel.querySelectorAll('[data-plan]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.plan==='0')));
      }
    }
    directoryGroup=group;directoryGroupChosen=true;directoryComplex=recallComplex(group);
    try{window.localStorage?.setItem(DIRECTORY_SQUAD_KEY,group);}catch(_){}
  }
  try {
    const saved=window.localStorage?.getItem(DIRECTORY_SQUAD_KEY);
    if(typeof saved==='string'&&saved.length&&saved.length<=256){directoryGroup=saved;directoryGroupChosen=true;}
  }catch(_){}
  function recallComplex(group) {
    try { return localStorage.getItem('swl-training-complex:' + group) || ''; } catch { return ''; }
  }
  directoryComplex = recallComplex(directoryGroup);
  function chooseComplex(id) {
    directoryComplex = id;
    try { localStorage.setItem('swl-training-complex:' + directoryGroup, id); } catch {}
    renderDirectory();
  }
  let orderScope='',orderRanks=new Map(),nextSkillCache=new Map();
  function resetDirectoryOrder(){orderScope='';orderRanks.clear();nextSkillCache.clear();}
  function viewIsVisible(name,host){return Boolean(host)&& (typeof data?.view==='string'?data.view===name:!host.hidden);}
  function enterDirectory(){resetDirectoryOrder();if(data&&viewIsVisible('directory',directory))renderDirectory();}
  let circuitPinned=null;
  let analyticsGoalPlan='',analyticsGoalOrder='most';
  let priorityPinned=null,priorityScope='',priorityRenderedIds=[],priorityShowMore=false;
  const pct=(a,b)=>b?Math.round(a/b*100):0;
  const number=n=>Number(n||0).toLocaleString('en-GB',{maximumFractionDigits:1});
  const initials=name=>name.trim().split(/\s+/).filter((_,i,a)=>i===0||i===a.length-1).map(s=>Array.from(s)[0]).join('');
  const apparatus=()=>['floor','vault','combined'].includes(data?.apparatus)?data.apparatus:'floor';
  const apparatusLabel=(value=apparatus())=>value==='vault'?'Vault':value==='combined'?'Floor + Vault':'Floor';
  const apparatusShortLabel=()=>apparatus()==='combined'?'Combined':apparatusLabel();
  const scoreCategory=(value=apparatus())=>value==='floor'?'overall':value;
  const scopedSkills=(value=apparatus())=>data.skills.filter(skill=>value==='combined'||(value==='vault'?skill.category==='vault':skill.category!=='vault'));
  const scopedCategories=()=>data.categories.filter(category=>apparatus()==='combined'||(apparatus()==='vault'?category.id==='vault':category.id!=='vault'));
  function changeApparatus(value) {
    if(!['floor','vault','combined'].includes(value)||value===apparatus())return;
    priorityPinned=null;analyticsRankCategory='overall';analyticsRankMetric='points';
    actions.onApparatus?.(value);
  }
  const fireBadge=id=>data.fireBadge?.(id)||'';
  const streakLabel=id=>data.streakLabel?.(id)||'';
  const heatClass=(id,at)=>{const level=data.heatLevel?.(id,at)||(data.isOnFire(id,at)?'fire':'none');return level==='fire'?'is-on-streak':'';};
  const ageGroups=()=>data.ageCategories||[];
  const ageOf=g=>data.ageCategory?.(g)||'unknown';
  const ageLabel=c=>c.name+' · '+c.range;
  const groupKey=coach=>data.coachingGroupKey?.(coach)||(String(coach||'').trim().toLowerCase()==='coaches'?'coaches':coach);
  const isCoach=g=>data.isCoachParticipant?.(g)??(groupKey(g?.coach)==='coaches');
  const coachBadge=g=>data.coachBadge?.(g)||'';
  const achievementBadge=g=>g?(data.achievementBadge?.(g)||''):'';
  const inGroup=(g,group)=>data.inGroup?.(g,group)??(group==='overall'||(group==='all'?!isCoach(g):group==='senior'?['Marx','Dan','Isabella'].includes(g.coach):groupKey(g.coach)===groupKey(group)));
  const groupName=group=>group==='selection'?'Selected gymnasts ('+analyticsSelectedIds.length+')':group==='all'?'All squads':group==='overall'?'Overall · all squads + coaches':group==='coaches'?'Coaches':data.groupLabel(group);
  const countNoun=(group,n)=>group==='coaches'?(n===1?'coach':'coaches'):group==='overall'?(n===1?'participant':'participants'):(n===1?'gymnast':'gymnasts');
  const memberships=g=>data.squadMemberships?.(g)||[groupKey(g.coach)];
  const personGroups=g=>data.gymnastSquadLabel?.(g)||data.groupLabel(g.coach);
  function groupOptions() {return [...new Set(data.gymnasts.flatMap(memberships))].sort((a,b)=>Number(a==='coaches')-Number(b==='coaches'));}
  const htmlCache=new WeakMap();
  const lazyAnalytics=new Map(),openAnalytics=new Set();
  // These roots contain delegated controls. Reconcile their owned markup rather
  // than discarding focused controls and every untouched gymnast after a tick.
  function nodeKey(node) {
    if(node.nodeType!==1)return '';
    for(const name of ['id','data-directory-gymnast','data-directory-section','data-analytics-disclosure','data-priority-row','data-priority-skill']){
      const value=node.getAttribute(name);if(value!==null)return name+':'+value;
    }
    return '';
  }
  function patchNode(current,next) {
    if(current.isEqualNode(next))return;
    htmlCache.delete(current);
    if(current.nodeType!==1){if(current.nodeValue!==next.nodeValue)current.nodeValue=next.nodeValue;return;}
    const preserveOpen=current.tagName==='DETAILS';
    for(const attribute of [...current.attributes])if(!(preserveOpen&&attribute.name==='open')&&!next.hasAttribute(attribute.name))current.removeAttribute(attribute.name);
    for(const attribute of [...next.attributes])if(!(preserveOpen&&attribute.name==='open')&&current.getAttribute(attribute.name)!==attribute.value)current.setAttribute(attribute.name,attribute.value);
    patchChildren(current,next);
  }
  function patchChildren(current,next) {
    let cursor=current.firstChild;
    for(const wanted of [...next.childNodes]){
      const key=nodeKey(wanted);
      let candidate=cursor;
      if(key&&nodeKey(candidate||{})!==key)candidate=[...current.childNodes].find(node=>nodeKey(node)===key)||null;
      const compatible=candidate&&candidate.nodeType===wanted.nodeType&&candidate.nodeName===wanted.nodeName&&nodeKey(candidate)===key;
      if(!compatible){const added=wanted.cloneNode(true);current.insertBefore(added,cursor);cursor=added.nextSibling;continue;}
      if(candidate!==cursor)current.insertBefore(candidate,cursor);
      patchNode(candidate,wanted);cursor=candidate.nextSibling;
    }
    while(cursor){const next=cursor.nextSibling;current.removeChild(cursor);cursor=next;}
  }
  const focusControls='button,input,select,summary,a,[tabindex]';
  const focusData=['swlAchievement','achievementGymnast','gymnast','directoryGroup','analyticsAge','analyticsGroup','quickSkill','quickRenew','quickGymnast','mapGymnast','mapSkill','v2Focus','analyticsComparison','analyticsCategory','analyticsPerson','analyticsApparatus','priorityMark','prioritySkill','priorityGymnast','attendanceHide','attendanceRestore','progressRange','directorySelect','directorySelectionAction','panelComparison','priorityMore','analyticsGoalPlan','analyticsGoalOrder','openGoals'];
  function focusKey(root) {
    const e=document.activeElement;if(!e||!root.contains(e))return null;
    const dataset=Object.fromEntries(focusData.filter(key=>e.dataset?.[key]!==undefined).map(key=>[key,e.dataset[key]]));
    const kind=['age-bar','age-cohort','directory-profile','directory-quick-skill','directory-quick-renew'].find(name=>e.classList?.contains(name))||'';
    return {element:e,id:e.id,dataset,kind,tag:e.tagName,selection:e.selectionStart,end:e.selectionEnd,
      summary:e.tagName==='SUMMARY'?[...root.querySelectorAll('summary')].indexOf(e):-1};
  }
  function restore(root,key) {
    if(!key)return;
    if(key.element.isConnected&&root.contains(key.element))return;
    let el=key.id?root.querySelector('#'+key.id):null;
    if(!el&&Object.keys(key.dataset).length)el=[...root.querySelectorAll(focusControls)].find(e=>
      (!key.tag||e.tagName===key.tag)&&(!key.kind||e.classList?.contains(key.kind))&&Object.entries(key.dataset).every(([k,v])=>e.dataset?.[k]===v));
    if(!el&&key.summary>=0)el=root.querySelectorAll('summary')[key.summary];
    if(!el||el.disabled)return;
    el.focus({preventScroll:true});
    if(typeof key.selection==='number')try{el.setSelectionRange(key.selection,key.end??key.selection);}catch(_){}
  }
  function commitHTML(host,html) {
    if(!host||htmlCache.get(host)===html)return false;
    const focus=focusKey(host);
    const scroll=[...host.querySelectorAll('.skill-map-scroll')].map(el=>({left:el.scrollLeft,top:el.scrollTop}));
    const legends=[...host.querySelectorAll('details.map-legend')].map(el=>el.open);
    const disclosures=new Map([...host.querySelectorAll('details[data-analytics-disclosure]')].map(el=>[el.dataset.analyticsDisclosure,el.open]));
    const patchable=['directoryResults','analyticsContent','circuitStations'].includes(host.id)&&typeof document.createElement==='function'&&typeof host.insertBefore==='function';
    if(patchable){const template=document.createElement('template');template.innerHTML=html;patchChildren(host,template.content);}else host.innerHTML=html;
    htmlCache.set(host,html);
    host.querySelectorAll('.skill-map-scroll').forEach((el,i)=>{if(scroll[i]){el.scrollLeft=scroll[i].left;el.scrollTop=scroll[i].top;}});
    host.querySelectorAll('details.map-legend').forEach((el,i)=>{if(legends[i]!==undefined)el.open=legends[i];});
    host.querySelectorAll('details[data-analytics-disclosure]').forEach(el=>{if(disclosures.has(el.dataset.analyticsDisclosure))el.open=disclosures.get(el.dataset.analyticsDisclosure);});
    restore(host,focus);return true;
  }
  function refreshLazyAnalytics(details) {
    const id=details?.dataset?.analyticsDisclosure,factory=lazyAnalytics.get(id);
    if(!factory)return;
    if(details.open){openAnalytics.add(id);commitHTML(details.querySelector('.a31-disclosure-content'),factory()||'<p class="v2-empty small">No recorded information for this view yet.</p>');window.SWLInteractionPolish?.refresh(details);}
    else openAnalytics.delete(id);
  }
  function mount(config) {
    if(directory)return;actions=config;directory=config.directory;analytics=config.analytics;
    directory.innerHTML=`<h1 class="sr">Gymnasts</h1><div class="directory-tools"><div class="directory-primary-tools"><label class="directory-search" for="directorySearch"><span aria-hidden="true">⌕</span><input id="directorySearch" type="search" aria-label="Search gymnasts" placeholder="Search any gymnast…" autocomplete="off"></label><div class="directory-squad-tools"><label for="directoryGroups">Choose squad</label><span id="studioSquad" aria-hidden="true"></span><select id="directoryGroups"><option value="all">All squads</option></select></div></div><div class="directory-quick-switch" role="group" aria-label="Quick complex switching"><button type="button" id="directoryComplexPrevious" aria-label="Previous complex" title="Previous complex" disabled>‹</button><button type="button" id="complexJump" class="directory-quick-switch-choice" aria-haspopup="dialog"><span>Training complex</span><strong id="directoryComplexCurrent" aria-live="polite">Choose a complex</strong></button><button type="button" id="directoryComplexNext" aria-label="Next complex" title="Next complex" disabled>›</button></div><div class="directory-complex-footer"><p id="directoryComplexHint">One complex at a time. Your choice appears below every gymnast.</p><button type="button" class="quiet" id="directoryComplexClear" hidden>Clear complex</button></div><details class="directory-filter-panel" id="directoryFilters"><summary><span class="directory-filter-copy"><strong>More options</strong></span><span class="directory-filter-chevron" aria-hidden="true">⌄</span></summary><div class="directory-filter-content"><div class="directory-extra-tools"><button type="button" class="quiet directory-change-programme" data-view="home">Change programme</button></div></div></details></div><button type="button" id="directoryReorder" class="quiet">↻ Reorder</button><div id="directorySelectionToolbar"></div><div id="directoryResults"></div><div id="directoryAttendanceStatus"></div>`;
    const options=directory.querySelector('.directory-filter-content');
    for(const selector of ['.directory-complex-footer','#directoryReorder','#directorySelectionToolbar'])options.append(directory.querySelector(selector));
    directory.querySelector('#directoryFilters').insertAdjacentHTML('beforebegin','<div class="directory-secondary-tools" id="directorySecondary"></div>');
    const secondary=directory.querySelector('#directorySecondary');
    secondary.append(directory.querySelector('#directoryComplexClear'));
    secondary.append(directory.querySelector('#directoryFilters'));
    const primary=directory.querySelector('.directory-primary-tools');
    primary.style.gridTemplateColumns='minmax(0,1fr) 44px auto';
    primary.insertAdjacentHTML('beforeend','<button type="button" id="findName" class="quiet" aria-label="Search gymnasts" aria-expanded="false" aria-controls="nameSearchBox"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></svg></button>');
    primary.insertAdjacentHTML('afterend','<div id="nameSearchBox" style="position:relative" hidden></div>');
    const searchBox=directory.querySelector('#nameSearchBox'),find=directory.querySelector('#findName');
    searchBox.append(directory.querySelector('.directory-search'));
    find.addEventListener('click',()=>{
      searchBox.hidden=!searchBox.hidden;
      find.setAttribute('aria-expanded',String(!searchBox.hidden));
      const input=directory.querySelector('#directorySearch');
      if(searchBox.hidden){input.value='';input.dispatchEvent(new Event('input'));}else input.focus();
    });
    primary.insertAdjacentHTML('beforeend','<button type="button" class="quiet" id="circuitButton" aria-expanded="false" aria-controls="squadCircuit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M9 6h7a4 4 0 0 1 0 8H8a4 4 0 0 0 0 8M6 9v3m12 3v-2"/></svg><span>Circuits</span></button>');
    directory.querySelector('#directorySecondary').insertAdjacentHTML('beforebegin','<section id="squadCircuit" hidden aria-label="Floor circuit ideas"><header class="circuit-heading"><div><h2>Floor circuits</h2></div><button type="button" id="closeCircuit" class="quiet" aria-label="Close circuits">×</button></header><div class="circuit-plans" role="group" aria-label="Choose circuit">'+['Basics','Upgrades'].map((label,i)=>`<button type="button" data-plan="${i}" aria-controls="circuitStations" aria-pressed="${i===0}">${label}</button>`).join('')+'</div><div id="circuitStations"></div></section>');
    const circuit=directory.querySelector('#squadCircuit'),trigger=directory.querySelector('#circuitButton');
    trigger.addEventListener('click',()=>{circuitPinned=null;circuit.hidden=!circuit.hidden;trigger.setAttribute('aria-expanded',String(!circuit.hidden));renderSquadCircuit();});
    circuit.addEventListener('click',e=>{
      if(e.target.closest('#closeCircuit')){circuit.hidden=true;circuitPinned=null;trigger.setAttribute('aria-expanded','false');trigger.focus({preventScroll:true});return;}
      const choice=e.target.closest('[data-plan]');if(!choice)return;
      circuit.dataset.plan=choice.dataset.plan;circuit.querySelectorAll('[data-plan]').forEach(b=>b.setAttribute('aria-pressed',String(b===choice)));renderSquadCircuit();
    });
    directory.querySelector('.directory-quick-switch').insertAdjacentHTML('afterend','<div id="directoryStep" class="junior-step" hidden></div>');
    directory.refreshPicker = window.SWLCoaching?.mountPicker(directory, {options:complexOptions,selected:()=>directoryComplex,choose:chooseComplex,step:switchComplex});
    window.SWLSearch?.mount({input:directory.querySelector('#directorySearch'),onSelect:id=>actions.openGymnast(id)});
    directory.querySelector('#directoryReorder').addEventListener('click',enterDirectory);
    directory.querySelector('#directorySearch').addEventListener('input',renderDirectory);
    directory.querySelector('#directoryGroups').addEventListener('change',e=>{
      rememberDirectoryGroup(e.target.value);
      directory.querySelector('#directorySearch').value='';
      renderDirectory();
    });
    directory.querySelector('#directoryComplexPrevious').addEventListener('click',()=>switchComplex(-1));
    directory.querySelector('#directoryComplexNext').addEventListener('click',()=>switchComplex(1));
    directory.querySelector('#directoryComplexClear').addEventListener('click',()=>{chooseComplex('');directory.querySelector('#directoryComplexNext').focus({preventScroll:true});});
    window.SWLDirectoryAttendance?.mount({root:directory,getGymnasts:()=>data?.gymnasts||[],achievementIcons:g=>data?.achievementIcons?.(g)||'',onChange:()=>renderDirectory()});
    window.SWLDirectorySelection?.mount({root:directory,getGymnasts:()=>data?.gymnasts||[],onChange:()=>renderDirectory(),onAnalyse:()=>{analyticsFromDirectory();actions.setView('analytics');}});
    analytics.innerHTML=`<div class="analytics-heading analytics-heading-compact"><h1 class="sr">Analytics</h1></div><div class="analytics-filters analytics-controls51"><label class="analytics-squad-picker">Analysing<select id="analyticsGroup"></select></label><div class="analytics-apparatus-control"><span class="analytics-control-label">Apparatus</span><div id="analyticsApparatusButtons" class="a31-segments" role="group" aria-label="Analytics apparatus">${[['floor','Floor'],['vault','Vault'],['combined','Combined']].map(([value,label])=>`<button type="button" id="analytics-apparatus-${value}" data-analytics-apparatus="${value}" aria-pressed="${value==='floor'}">${label}</button>`).join('')}</div></div><div class="sr"><span id="analyticsScopeOrigin"></span><strong id="analyticsSquadScope"></strong></div></div><div id="analyticsDrilldown" class="analytics-drilldown" hidden><button type="button" class="quiet" data-analytics-reset></button></div><details class="analytics-extra-controls"><summary>Compare or narrow this view</summary><div class="analytics-extra-fields"><label class="analytics-compare-picker">Compare with<select id="analyticsCompareGroup"><option value="">No comparison</option></select></label><label>Gymnast<select id="analyticsGymnast"></select></label></div><div id="analyticsComparisonSummary"></div></details><div id="analyticsContent"></div>`;
    window.SWLCoaching?.mountTerms(analytics,renderAnalytics);
    window.SWLGymnastProgress?.mount(analytics);
    analytics.querySelector('#analyticsGroup').addEventListener('change',e=>{analyticsGroup=e.target.value;analyticsSelectedIds=directorySelectionIds();analyticsGymnast='all';analyticsAge='all';priorityPinned=null;renderAnalytics();});
    analytics.querySelector('#analyticsCompareGroup').addEventListener('change',e=>{analyticsCompareGroup=e.target.value;renderAnalytics();});
    analytics.querySelector('#analyticsGymnast').addEventListener('change',e=>{analyticsGymnast=e.target.value;renderAnalytics();});
    analytics.addEventListener('change',e=>{
      if(e.target.id==='analyticsRankMetric'){analyticsRankMetric=e.target.value;renderAnalytics();}
    });
    analytics.addEventListener('toggle',e=>{
      if(e.target.isConnected&&lazyAnalytics.has(e.target.dataset?.analyticsDisclosure)){refreshLazyAnalytics(e.target);return;}
      if(!e.target.isConnected||!e.target.matches?.('details[data-priority-detail]'))return;
      if([...analytics.querySelectorAll('details[data-priority-detail]')].some(el=>el.open)){
        if(!priorityPinned)priorityPinned={scope:priorityScope,ids:[...priorityRenderedIds]};
      }else if(priorityPinned){priorityPinned=null;renderAnalytics();}
    },true);
    analytics.addEventListener('click',e=>{
      const goalOrder=e.target.closest('[data-analytics-goal-order]');if(goalOrder){analyticsGoalOrder=goalOrder.dataset.analyticsGoalOrder;renderAnalytics();return;}
      const goalPlan=e.target.closest('[data-analytics-goal-plan]');if(goalPlan){analyticsGoalPlan=goalPlan.dataset.analyticsGoalPlan;renderAnalytics();return;}
      if(e.target.closest('[data-clear-comparison]')){analyticsCompareGroup='';renderAnalytics();analytics.querySelector('#analyticsCompareGroupButton').focus({preventScroll:true});return;}
      if(e.target.closest('[data-priority-more]')){priorityShowMore=!priorityShowMore;if(!priorityShowMore&&![...analytics.querySelectorAll('details[data-priority-detail]')].slice(0,5).some(el=>el.open))priorityPinned=null;renderAnalytics();return;}
      const apparatusButton=e.target.closest('[data-analytics-apparatus]');if(apparatusButton){if(!apparatusButton.disabled)changeApparatus(apparatusButton.dataset.analyticsApparatus);return;}
      if(e.target.closest('[data-analytics-reset]')){analyticsFromDirectory();renderAnalytics();return;}
      const progressButton=e.target.closest('[data-progress-range]');if(progressButton){const days=Number(progressButton.dataset.progressRange);if([7,28,56].includes(days)){progressRange=days;renderAnalytics();}return;}
      if(e.target.closest('[data-progress-floor]')){changeApparatus('floor');return;}
      const comparison=e.target.closest('[data-analytics-comparison]');if(comparison){analyticsComparison=comparison.dataset.analyticsComparison;renderAnalytics();return;}
      const category=e.target.closest('[data-analytics-category]');if(category){analyticsRankCategory=category.dataset.analyticsCategory;analyticsRankMetric='points';renderAnalytics();if(category.dataset.v2Focus==='category-chart')analytics.querySelector('#analyticsStandings')?.scrollIntoView({behavior:'smooth',block:'start'});return;}
      const person=e.target.closest('[data-analytics-person]');if(person){selectGymnast(person.dataset.analyticsPerson);renderAnalytics();analytics.scrollIntoView({behavior:'instant',block:'start'});return;}
      const age=e.target.closest('[data-analytics-age]');if(age){analyticsAge=age.dataset.analyticsAge;analyticsGymnast='all';renderAnalytics();analytics.scrollIntoView({behavior:'instant',block:'start'});return;}const b=e.target.closest('[data-analytics-group]');if(b){analyticsGroup=b.dataset.analyticsGroup;if(analyticsGroup==='coaches')analyticsAge='all';analyticsGymnast='all';renderAnalytics();analytics.scrollIntoView({behavior:'instant',block:'start'});}});
  }
  function render(next) {data=next;if(!directory)return;if(viewIsVisible('directory',directory))renderDirectory();if(viewIsVisible('analytics',analytics))renderAnalytics();}
  const shortSkills={
    'rolls-base-0':'HS → fwd roll','rolls-base-full-turn':'Full turn jump','rolls-base-2':'Bwd roll → support',
    'rolls-upgrade-dive':'Dive roll','rolls-upgrade-1':'1½ turn jump','rolls-upgrade-2':'Bwd roll → HS',
    'rolls-pro-0':'HS pir. → fwd roll','rolls-pro-1':'Split jump','rolls-pro-hold3':'Bwd roll → HS 3s',
    'acro-base-0':'Bwd walkover','acro-base-full-spin':'Full spin','acro-base-one-hand':'1-hand cartwheel',
    'acro-upgrade-0':'Split flick','acro-upgrade-1':'1½ spin','acro-upgrade-2':'Chassé free CW',
    'acro-pro-roundoff-flick':'Round-off → flick','acro-pro-1':'Double spin','acro-pro-handspring':'Handspring',
    'leaps-base-0':'Split leap','leaps-base-cat':'Cat leap','leaps-base-scissor':'Scissor kick',
    'leaps-base-1':'Cat leap 1/1','leaps-base-2':'Split change','leaps-upgrade-w-hop':'W hop',
    'handstands-base-0':'HS · 5s','handstands-base-1':'HS · 10s','handstands-base-2':'HS · 30s',
    'vault-run-0':'Run','vault-run-1':'Hurdle jump','vault-run-2':'Arm swing',
    'vault-vaults-0':'Handspring','vault-vaults-1':'Half on','vault-vaults-2':'½ on ½ off'
  };
  const directoryGate=()=>tools.forSquad(directoryGroup,data);
  function trainingLabel(c,tier,label){
    if(c.id==='vault'||c.id==='handstands')return c.id==='handstands'?'Handstand holds':label;
    const category=c.id==='rolls'?'Rolls':c.name;
    return category+' · '+({base:'Basics',upgrade:'Upgrades',pro:'Pro'})[tier];
  }
  function complexOptions(gate=directoryGate()) {
    const tierOrder={base:0,upgrade:1,pro:2};
    const order=complex=>complex.category==='handstands'?3:complex.category==='vault'?(complex.tier==='run'?4:5):(tierOrder[complex.tier]??6);
    return data.categories.flatMap(c=>c.tiers.map(([tier,label])=>({id:c.id+'-'+tier,tier,category:c.id,label:trainingLabel(c,tier,label),skills:data.skills.filter(k=>k.category===c.id&&k.tier===tier)}))).filter(c=>c.skills.length===3).sort((a,b)=>order(a)-order(b))
      .map((c,i)=>({...c,number:i+1}))
      .filter(c=>tools.allowed(gate,c.category,c.tier)).concat([{id:'next-three',label:'Next three skills',skills:[],personal:true}]);
  }
  function switchComplex(direction) {
    if(!data?.hasLoaded)return;
    const options=complexOptions();if(!options.length)return;
    const current=options.findIndex(c=>c.id===directoryComplex);
    const next=current<0?(direction>0?0:options.length-1):(current+direction+options.length)%options.length;
    chooseComplex(options[next].id);window.SWLInteractionPolish?.complex(direction);
  }
  const normaliseName=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('en-GB').replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  function nameMatches(g,query) {
    const tokens=normaliseName(query).split(/\s+/).filter(Boolean),name=normaliseName(g.name);
    return tokens.length>0&&tokens.every(token=>name.includes(token));
  }
  function quickMarks(g,complex) {
    if(!complex)return '';
    const gate=tools.forGymnast(g,data,directoryGroup);
    if(!complex.personal&&!tools.allowed(gate,complex.category,complex.tier))return '';
    if(complex.personal){if(!nextSkillCache.has(g.id))nextSkillCache.set(g.id,skillPriorities([g],{limit:3,scope:'floor'}).map(r=>r.skill));complex={...complex,skills:nextSkillCache.get(g.id)};if(!complex.skills.length)return '<div class="directory-quick">All eligible skills are Perfect</div>';} 
    return `<div class="directory-quick"${window.SWLDirectorySelection?.isActive()?' inert':''} role="group" aria-label="${esc(complex.label)} for ${esc(g.name)}"><span class="directory-quick-label">${esc(complex.label)}</span><div class="directory-quick-grid">${complex.skills.map(k=>{
      const level=data.mark(g.id,k.id),fresh=data.skillFreshness(g.id,k.id),status=['Unticked','Achieved','Perfect'][level],next=['Achieved','Perfect','Unticked'][level];
      const renewalDays=fresh.days===null?'Renewal pending':fresh.days===0?'Due now':`${fresh.days} ${fresh.days===1?'day':'days'} left`,renewalId=`quick-days-${g.id}-${k.id}`;
      return `<div class="directory-quick-cell level-${level}${fresh.due?' is-due':''}"><button type="button" id="quick-${esc(g.id)}-${esc(k.id)}" class="directory-quick-skill level-${level}" data-quick-skill="${esc(k.id)}" data-quick-gymnast="${esc(g.id)}" aria-label="${esc(g.name)} · ${esc(k.name)}: ${status}. Mark ${next}${fresh.due?'. Renewal due':''}" title="${esc(k.name)} · ${status}${fresh.due?' · due for renewal':''}"${data.canEdit===false||window.SWLDirectorySelection?.isActive()?' disabled':''}><span aria-hidden="true">${['○','✓','✓✓'][level]}</span><strong>${esc(shortSkills[k.id]||k.name)} ${data.starTag?.(k)||''}</strong>${fresh.previouslyExpired?'<small class="previous-perfect" title="A previous Perfect mark expired">Previously Perfect</small>':''}</button>${fresh.due?`<div class="directory-quick-renewal"><span class="directory-quick-days" id="${esc(renewalId)}">${esc(renewalDays)}</span><button type="button" id="quick-renew-${esc(g.id)}-${esc(k.id)}" class="directory-quick-renew" data-renewal-urgency="${fresh.days<=1?'final':'due'}" data-quick-renew="${esc(k.id)}" data-quick-gymnast="${esc(g.id)}" aria-label="Renew Perfect for ${esc(k.name)} for ${esc(g.name)} for 90 days" aria-describedby="${esc(renewalId)}"${data.canEdit===false||window.SWLDirectorySelection?.isActive()?' disabled':''}>↻ Renew</button></div>`:''}</div>`;
    }).join('')}</div></div>`;
  }
  function circuitMembers(people,skill) {
    const status=['Unticked','Achieved','Perfect'],symbols=['○','✓','✓✓'];
    return `<div class="circuit-members"><p>${data.canEdit===false?'Unlock scoring to update marks.':'✓ Achieved · ✓✓ Perfect'}</p><ul>${people.slice().sort((a,b)=>a.name.localeCompare(b.name,'en-GB')).map(g=>{
      const level=data.mark(g.id,skill.id);
      return `<li id="circuit-person-${esc(skill.id)}-${esc(g.id)}"><strong>${esc(g.name)}</strong><div class="v4-mark-controls" role="group" aria-label="${esc(skill.name)} for ${esc(g.name)}">${status.map((label,value)=>`<button type="button" id="circuit-mark-${esc(g.id)}-${esc(skill.id)}-${value}" class="v4-mark-button mark-${value}" data-priority-mark="${value}" data-priority-skill="${esc(skill.id)}" data-priority-gymnast="${esc(g.id)}" aria-label="${esc(g.name)} · ${esc(skill.name)}: ${label}" aria-pressed="${level===value}"${data.canEdit===false?' disabled':''}>${symbols[value]}</button>`).join('')}</div></li>`;
    }).join('')}</ul></div>`;
  }
  function circuitTargets(gymnast) {
    const goals = window.SWLProfileGoals;
    const model = goals?.build?.({gymnast, plan:analyticsGoalPlan, mark:data.mark, goalMarks:data.state.goalMarks});
    const floor = model?.sections.find(section => section.id === 'floor');
    const needed = new Set();
    const programme = new Set();
    function includeSkill(item) {
      if (item.kind === 'skill') programme.add(item.id);
      else item.items?.forEach(includeSkill);
    }
    for (const requirement of floor?.requirements || []) {
      // Track the minimum spin for this pathway. Group progress can promote it.
      if (requirement.id === 'spin') includeSkill(requirement.items[0]);
      else requirement.items.forEach(includeSkill);
      if (requirement.ready) continue;
      for (const item of goals.nextGoalSkills(requirement)) {
        if (item.kind === 'skill') needed.add(item.id);
      }
    }
    return {id:gymnast.id, needed, programme:floor ? programme : null, junior:model?.group === 'junior'};
  }

  // Follow related skills, not adjacent boxes. A turn jump is not a spin,
  // and an independent competition skill such as round-off flick stays eligible.
  const circuitProgressions = [
    ['acro-base-full-spin', 'acro-upgrade-1', 'acro-pro-1'],
    ['leaps-base-0', 'leaps-base-2'],
    ['leaps-base-cat', 'leaps-base-1'],
    ['leaps-base-scissor', 'leaps-upgrade-w-hop'],
    ['rolls-base-full-turn', 'rolls-upgrade-1'],
    ['rolls-base-0', 'rolls-upgrade-dive', 'rolls-pro-0'],
    ['rolls-base-2', 'rolls-upgrade-2', 'rolls-pro-hold3'],
    ['acro-base-one-hand', 'acro-upgrade-2'],
    ['acro-base-0', 'acro-upgrade-0']
  ];
  function circuitSteps(rows) {
    const byId = new Map(rows.map(row => [row.skill.id, row]));
    const steps = new Map();
    for (const path of circuitProgressions) {
      // Rows can omit fully mastered skills. From the easiest to the hardest,
      // stop at the first skill without a strict majority of Perfect marks.
      const remaining = path.map(id => byId.get(id)).filter(r => r && r.perfect < r.total);
      const focus = remaining.find(r => r.perfect * 2 <= r.total) || remaining.at(-1);
      for (const row of remaining) {
        steps.set(row.skill.id, row === focus ? path[0] : null);
      }
    }
    return steps;
  }
  function circuitPriorities(rows, people, plan) {
    if (!rows.length || !people.length) return [];
    const tie = (a, b) => (b.skill.achievementBonus || 0) - (a.skill.achievementBonus || 0) ||
      b.skill.points - a.skill.points || a.skill.name.localeCompare(b.skill.name, 'en-GB');
    if (plan === '0') {
      return rows.filter(r => r.skill.tier === 'base' && r.perfect < r.total)
        .sort((a,b) => b.toAchieve - a.toAchieve || b.toPerfect - a.toPerfect || tie(a,b));
    }
    const steps = circuitSteps(rows);
    const targets = people.map(circuitTargets);
    // Upgrades stay separate from basics. Prefer skills whose previous step
    // is already Perfect for a majority, then use competition gaps as before.
    const prior = new Map();
    for (const path of circuitProgressions) {
      path.slice(1).forEach((id, i) => prior.set(id, path[i]));
    }
    const priorRows = new Map(rows.map(r=>[r.skill.id,r]));
    const ranked = rows.filter(row => row.skill.tier!=='base' && row.perfect < row.total)
      .map(row => {
        const {id, achievementBonus} = row.skill;
        const root = steps.get(id);
        const promoted = root && root !== id;
        const entry = priorRows.get(prior.get(id));
        const prerequisite = entry ? entry.perfect : row.total;
        const available = !prior.has(id) || promoted;
        const ready = available && prerequisite * 2 > row.total;
        let priorityCount = 0, goalCount = 0, priorityMissing = 0;
        for (const gymnast of targets) {
          const mark = data.mark(gymnast.id, id);
          if (mark === 2) continue;
          const goal = gymnast.needed.has(id);
          const starred = achievementBonus && (!gymnast.programme || gymnast.programme.has(id));
          // Carry the training priority into the next step without changing
          // anyone's actual competition requirements or the value of a mark.
          const nextStep = promoted && !gymnast.junior && achievementBonus;
          if (goal || starred || nextStep) {
            priorityCount++;
            if (goal) goalCount++;
            if (mark === 0) priorityMissing++;
          }
        }
        return {...row, priorityCount, goalCount, priorityMissing,
          promoted:Boolean(promoted), ready, prerequisite};

      })
      .sort((a,b) => Number(b.ready)-Number(a.ready) ||
        (!a.ready ? Number(a.skill.tier==='pro')-Number(b.skill.tier==='pro') || b.prerequisite-a.prerequisite : 0) ||
        b.priorityCount - a.priorityCount || b.goalCount - a.goalCount ||
        b.priorityMissing - a.priorityMissing ||
        Number(b.promoted && !b.priorityCount) - Number(a.promoted && !a.priorityCount) ||
        a.perfect - b.perfect || b.toAchieve - a.toAchieve || tie(a,b));
    // At most one step from a skill family per circuit.
    const families=new Map(circuitProgressions.flatMap(path=>path.map(id=>[id,path[0]])));
    const used=new Set();
    return ranked.filter(row=>{
      const family=families.get(row.skill.id)||row.skill.id;
      if(used.has(family))return false;
      used.add(family);return true;
    });
  }
  function circuitNote(plan,count){
    if(plan==='0')return 'Basics with the most missing ticks come first. Ties favour skills with more single ticks.';
    const minimum=count?' ('+(Math.floor(count/2)+1)+' of '+count+')':'';
    return 'Competition upgrades come first when over half'+minimum+' have perfected the previous skill.';
  }

  function renderSquadCircuit() {
    const panel=directory.querySelector('#squadCircuit');
    if(panel.hidden||!data)return;
    const plan=panel.dataset.plan||'0';
    const gate=directoryGate();
    const people=data.gymnasts.filter(g=>inGroup(g,directoryGroup)&&!window.SWLDirectoryAttendance?.isHidden(g.id)&&
      (plan==='0'||gate||tools.allowed(tools.forGymnast(g,data,directoryGroup),'rolls','upgrade')));
    const scope=directoryGroup+'|'+plan+'|'+analyticsGoalPlan+'|'+(gate?.expanded?'all':gate?.stage)+'|'+people.map(g=>g.id).sort().join(',');
    if(circuitPinned?.scope!==scope)circuitPinned=null;
    const rows=data.hasLoaded?skillPriorities(people,{scope:'floor',limit:Infinity,includeComplete:true,gate}):[];
    let stations=[];
    if(circuitPinned)stations=circuitPinned.ids.map(id=>rows.find(r=>r.skill.id===id)).filter(Boolean);
    else {
      stations=circuitPriorities(rows,people,plan).slice(0,3);
      if(stations.length)circuitPinned={scope,ids:stations.map(r=>r.skill.id)};
    }
    const note=`<p id="circuitNote" class="circuit-context" aria-live="polite" aria-atomic="true">${circuitNote(plan,data.hasLoaded?people.length:0)}</p>`;
    const html=stations.length?`<div class="circuit-skill-list">${stations.map((r,i)=>{
      const gaps = [];
      if (r.toAchieve) gaps.push(`${r.toAchieve} to achieve`);
      if (r.toPerfect) gaps.push(`${r.toPerfect} to perfect`);
      return `<details data-analytics-disclosure="circuit-${esc(scope)}-${esc(r.skill.id)}"><summary><span class="circuit-number">${i+1}</span><div><strong>${esc(r.skill.name)} ${data.starTag?.(r.skill)||''}</strong><small>${gaps.join(' · ') || 'All perfect'}</small><span class="studio-mastery" aria-hidden="true"><i style="width:${100 * r.perfect/r.total}%"></i><b style="width:${100 * r.toPerfect/r.total}%"></b></span></div><span class="circuit-view">Gymnasts</span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m6 8 4 4 4-4"/></svg></summary>${circuitMembers(people,r.skill)}</details>`;
    }).join('')}</div>`:!data.hasLoaded?'<p class="circuit-empty">Loading squad skills…</p>':!people.length?'<p class="circuit-empty">No gymnasts present in this squad.</p>':plan==='0'?'<p class="circuit-empty">All basics are Perfect. Try Upgrades.</p>':gate&&!gate.expanded&&gate.stage===0?'<p class="circuit-empty">Reach the squad target above or tap Show all to try upgrades.</p>':'<p class="circuit-empty">All available upgrades are Perfect.</p>';
    commitHTML(directory.querySelector('#circuitStations'),note+html);
  }
  function renderDirectory() {
    if(!data)return;
    window.SWLSquadThemes?.mount(directory,directoryGroup,groupName(directoryGroup));
    const rename=directory.querySelector('#renameSquadButton');
    if(rename&&rename.parentElement?.classList?.contains('directory-squad-tools'))directory.querySelector('.directory-extra-tools').append(rename);
    const key=focusKey(directory),groups=groupOptions(),skills=data.skills;
    const gate=directoryGate();
    tools.mountProgress(directory.querySelector('#directoryStep'),gate,()=>{
      resetDirectoryOrder();circuitPinned=null;renderDirectory();
    });
    const complexes=complexOptions(gate);
    if(directoryComplex&&!complexes.some(c=>c.id===directoryComplex))directoryComplex='';
    const complex=complexes.find(c=>c.id===directoryComplex);
    const scope=directoryGroup+'|'+directoryComplex+'|'+(gate?.expanded?'all':gate?.stage);if(scope!==orderScope){resetDirectoryOrder();orderScope=scope;}
    if(data.hasLoaded&&orderRanks.size===0){const count=g=>complex?.personal?skillPriorities([g],{limit:3,scope:'floor'}).reduce((n,r)=>n+data.mark(g.id,r.skill.id),0):complex?complex.skills.reduce((n,k)=>n+data.mark(g.id,k.id),0):0;[...data.gymnasts].sort((a,b)=>count(a)-count(b)||a.name.localeCompare(b.name,'en-GB')).forEach((g,i)=>orderRanks.set(g.id,i));}
    renderSquadCircuit();
    const currentLabel=directory.querySelector('#directoryComplexCurrent');
    if(currentLabel)currentLabel.textContent=complex?.label||'Choose a complex';
    directory.refreshPicker?.(complex?.label || 'Choose a complex',data.hasLoaded,complex?.number);
    ['Previous','Next'].forEach(part=>{const button=directory.querySelector('#directoryComplex'+part);if(button)button.disabled=!data.hasLoaded||!complexes.length;});
    const clear=directory.querySelector('#directoryComplexClear');if(clear){clear.hidden=!complex;clear.disabled=!data.hasLoaded;}
    directory.querySelector('#directoryComplexHint').textContent=complex?(data.canEdit===false?'Scoring is locked. You can view the three marks below each name.':'✓ Achieved · ✓✓ Perfect. HS = handstand · CW = cartwheel.'): 'One complex at a time. Your choice appears below every gymnast.';
    const squadSelect=directory.querySelector('#directoryGroups');
    const squadOptions=[['all','All squads'],['floor','All floor & vault'],['afternoon','All Saturday afternoon floor & vault'],['senior','All senior squads'],['junior','All junior squads'],...groups.map(g=>[g,g==='coaches'?'Coaches':data.shortGroupLabel(g)]),['overall','Overall · all squads + coaches']];
    if(!squadOptions.some(([id])=>id===directoryGroup))squadOptions.push([directoryGroup,groupName(directoryGroup)]);
    commitHTML(squadSelect,squadOptions.map(([id,name])=>`<option value="${esc(id)}">${esc(name)}</option>`).join(''));
    squadSelect.value=directoryGroup;squadSelect.disabled=!data.hasLoaded;tools.bindSquads(squadSelect);
    const visibleName=groupName(directoryGroup)||squadSelect.selectedOptions[0]?.textContent||'Choose squad';
    const title=directory.querySelector('#studioSquad');
    if(title.textContent!==visibleName)title.textContent=visibleName;
    directory.dataset.singleSquad=String(groups.includes(directoryGroup));
    const query=directory.querySelector('#directorySearch').value.trim().toLocaleLowerCase('en-GB');
    const people=data.gymnasts.filter(g=>{
      if(!inGroup(g,directoryGroup))return false;
      const byName=nameMatches(g,query);
      if(window.SWLDirectoryAttendance?.isHidden(g.id))return byName;
      return !query||byName||personGroups(g).toLocaleLowerCase('en-GB').includes(query);
    });
    commitHTML(directory.querySelector('#directoryResults'),!data.hasLoaded?'<p class="v2-empty" role="status">Loading your squads…</p>':people.length?groups.map(group=>{
      const tickCount=g=>complex ? complex.skills.reduce((total,skill)=>total+data.mark(g.id,skill.id),0) : 0;
      const gymnasts=people.filter(g=>groups.includes(directoryGroup) ? group===directoryGroup&&inGroup(g,group) : groupKey(g.coach)===group).sort((a,b)=>(orderRanks.get(a.id)??9999)-(orderRanks.get(b.id)??9999)||a.name.localeCompare(b.name,'en-GB'));if(!gymnasts.length)return'';
      return `<section class="directory-section" data-directory-section="${esc(group)}"><div class="directory-section-head"><h2>${esc(groupName(group))}</h2><span>${gymnasts.length} ${countNoun(group,gymnasts.length)}</span></div><div class="directory-grid">${gymnasts.map(g=>{const s=data.summary(g.id,'combined'),due=skills.filter(k=>data.skillFreshness(g.id,k.id).due).length;return `<article class="directory-card${data.birthdayClass?.(g.id)||''}${heatClass(g.id)?' '+heatClass(g.id):''}${complex?' has-complex':''}" data-directory-gymnast="${esc(g.id)}"><div class="directory-profile-content"${window.SWLDirectorySelection?.isActive()?' inert':''}><button type="button" class="directory-profile" data-gymnast="${esc(g.id)}" aria-label="Open skills for ${esc(g.name)}${isCoach(g)?', coach':''}"></button><span class="directory-avatar" aria-hidden="true">${esc(initials(g.name))}</span><span class="directory-person"><strong>${esc(g.name)} ${coachBadge(g)} ${fireBadge(g.id)} ${achievementBadge(g)}</strong>${due?`<span class="due-badge">${due} due for renewal</span>`:''}</span><span class="directory-points"><b>${number(s.points)}</b><small>${streakLabel(g.id)||'pts ↗'}</small></span></div>${window.SWLDirectorySelection?.isActive()?window.SWLDirectorySelection.control(g):(window.SWLDirectoryAttendance?.control(g)||'')}${quickMarks(g,complex)}</article>`;}).join('')}</div></section>`;
    }).join(''):'<p class="v2-empty" role="status">No matching gymnasts. Try another name or squad.</p>');
    window.SWLSearch?.render(data,{group:directoryGroup});
    window.SWLDirectoryAttendance?.refresh();
    window.SWLDirectorySelection?.refresh({loaded:Boolean(data.hasLoaded)});
    window.SWLInteractionPolish?.refresh(directory);
    restore(directory,key);
  }
  function aggregate(people,at=Date.now()) {
    const counts={unticked:0,achieved:0,perfect:0,points:0,due:0,gains:0,onFire:0,hot:0,weeklyPoints:0};
    const horizon=[0,0,0,0],momentum=Array(7).fill(0);
    const gate=tools.forSquad(analyticsGroup,data);
    const skills=scopedSkills().filter(k=>tools.allowed(gate,k.category,k.tier)),categories=scopedCategories().filter(c=>skills.some(k=>k.category===c.id)).map(c=>({...c,total:0,achieved:0,perfect:0}));
    const duePeople=[];
    people.forEach(g=>{
      counts.points+=data.summary(g.id,scoreCategory()).points;let due=0;
      if(heatClass(g.id,at)==='is-on-streak')counts.onFire++;else if(data.heatLevel?.(g.id,at)==='hot')counts.hot++;
      counts.weeklyPoints+=data.weeklyPoints?.(g.id,at)||0;
      skills.forEach(skill=>{
        const level=data.mark(g.id,skill.id),fresh=data.skillFreshness(g.id,skill.id,at),cat=categories.find(c=>c.id===skill.category);cat.total++;
        counts[['unticked','achieved','perfect'][level]]++;if(level)cat.achieved++;if(level===2)cat.perfect++;
        if(fresh.due){counts.due++;due++;}
        if(level===2&&fresh.days!==null)horizon[Math.min(3,Math.max(0,Math.ceil(fresh.days/7)-1))]++;
        const earned=Date.parse(data.state.skillDates?.[g.id]?.[skill.id]?.earnedAt||'');
        if(level&&Number.isFinite(earned)&&earned<=at&&earned>at-7*DAY){counts.gains++;momentum[Math.max(0,Math.min(6,6-Math.floor((at-earned)/DAY)))]++;}
      });if(due)duePeople.push({g,due});
    });
    return {counts,horizon,momentum,categories,duePeople,total:people.length*skills.length};
  }
  function cohortStats(people,skills=scopedSkills()) {
    let achieved=0,perfect=0,levels=0;
    people.forEach(g=>skills.forEach(k=>{const level=data.mark(g.id,k.id);if(level===1)achieved++;if(level===2)perfect++;levels+=level;}));
    const total=people.length*skills.length;
    return {achieved,perfect,total,retained:achieved+perfect,progress:total?levels/(total*2)*100:0,
      average:people.length?people.reduce((sum,g)=>sum+data.summary(g.id,scoreCategory()).points,0)/people.length:0};
  }
  function stackedTrack(stats,extra='') {
    return `<span class="a31-stack ${extra}" aria-hidden="true"><i class="a31-perfect" style="width:${stats.total?stats.perfect/stats.total*100:0}%"></i><i class="a31-achieved" style="width:${stats.total?stats.achieved/stats.total*100:0}%"></i></span>`;
  }
  function chartKey() {return '<div class="a31-key"><span><i class="a31-perfect"></i>Perfect</span><span><i class="a31-achieved"></i>Achieved</span><span><i></i>Not yet</span></div>';}
  function squadComparisons(groups,people=data.gymnasts) {
    return groups.map(group=>{
      const members=people.filter(g=>inGroup(g,group)&&(analyticsAge==='all'||ageOf(g)===analyticsAge));
      const all=cohortStats(members);
      const value=analyticsComparison==='average'?all.average:analyticsComparison==='retained'?(all.total?all.retained/all.total*100:0):all.progress;
      return {group,members,all,value};
    }).sort((a,b)=>b.value-a.value||groupName(a.group).localeCompare(groupName(b.group),'en-GB'));
  }
  function renderSquadReadiness(groups,people) {
    const goals=window.SWLProfileGoals;
    const m=goals?.overviewModel({people,plan:analyticsGoalPlan,mark:data.mark,goalMarks:data.state.goalMarks});
    if(!m?.plan)return '<p class="v2-empty small">No competition goals assigned to this selection yet.</p>';
    const sources=groups.map(group=>({group,members:people.filter(g=>inGroup(g,group))}));
    if(analyticsCompareGroup&&!sources.some(r=>r.group===analyticsCompareGroup))sources.push({group:analyticsCompareGroup,members:comparisonPeople()});
    const rows=sources.map(({group,members})=>{
      const assigned=members.filter(g=>goals.build({gymnast:g}).plans.some(p=>p.id===m.plan.id));
      const models=assigned.map(g=>goals.build({gymnast:g,plan:m.plan.id,mark:data.mark,goalMarks:data.state.goalMarks}));
      const total=models.reduce((n,r)=>n+r.total,0),done=models.reduce((n,r)=>n+r.done,0);
      return {group,count:assigned.length,excluded:members.length-assigned.length,total,done,value:total?100*done/total:null};
    }).sort((a,b)=>(b.value??-1)-(a.value??-1)||groupName(a.group).localeCompare(groupName(b.group),'en-GB'));
    return `<p class="pg-a-scope">${esc(m.plan.label)} · Skill requirements and routine checks</p><div class="a31-squad-chart">${rows.map((r,i)=>`<button type="button" class="a31-squad-row${r.group===analyticsGroup?' is-selected':''}" data-analytics-group="${esc(r.group)}" aria-pressed="${r.group===analyticsGroup}" aria-label="${esc(groupName(r.group))}: ${r.value===null?'No assigned goals':number(r.value)+' percent competition readiness'}. Explore squad."><span class="a31-chart-rank">${String(i+1).padStart(2,'0')}</span><span class="a31-chart-name"><strong>${esc(groupName(r.group))}</strong><small>${r.count?`${r.done} / ${r.total} requirements ready · ${r.count} gymnasts`:'No gymnasts assigned this target'}${r.excluded&&r.count?` · ${r.excluded} unassigned`:''}</small></span><span class="a31-comparison-track" aria-hidden="true"><i style="width:${r.value??0}%"></i></span><span class="a31-chart-value">${r.value===null?'—':number(r.value)}<small>${r.value===null?'unassigned':'%'}</small></span></button>`).join('')}</div><p class="chart-note">Ready requirements across each squad, as a percentage of its assigned requirements. Every squad uses the competition target selected above, so larger squads have no advantage.</p>`;
  }
  function renderSquadComparison(groups,people) {
    const rows=squadComparisons(groups,people).filter(r=>r.members.length),active=rows.filter(r=>r.members.length),lead=active[0],max=analyticsComparison==='average'?Math.max(1,...rows.map(r=>r.value)):100;
    const metric=analyticsComparison==='average'?'average points':analyticsComparison==='retained'?'skills retained':'all-skills progress';
    const ageScope=analyticsAge==='all'?'All ages':ageLabel(ageGroups().find(c=>c.id===analyticsAge));
    const suffix=analyticsComparison==='average'?'pts':'%';
    const joint=lead&&active.filter(r=>Math.abs(r.value-lead.value)<0.00001).length>1;
    const insight=lead&&lead.value>0?`${joint?'Joint lead':'Leading'} · ${groupName(lead.group)}`:'A fresh starting line';
    return `<section class="analytics-panel analytics-wide a31-squad-panel"><div class="analytics-panel-head"><div><p class="eyebrow">A fair view of every squad</p><h2>Squad progress</h2></div><span class="a31-panel-index" aria-hidden="true">02 / COMPARE</span></div>
      <div class="a31-comparison-lead"><div${analyticsComparison==='readiness'?' hidden':''}><span>${esc(insight)}</span><strong>${lead&&lead.value>0?number(lead.value):'0'}<small>${suffix}</small></strong><p>${esc(metric)}${joint?' · tied at the top':''}</p></div><div class="a31-segments" role="group" aria-label="Squad comparison measure">${[['progress','All skills'],['average','Average points'],['retained','Skills retained'],['readiness','Competition readiness']].map(([id,label])=>`<button type="button" data-analytics-comparison="${id}" aria-pressed="${analyticsComparison===id}">${label}</button>`).join('')}</div></div>
      ${analyticsComparison==='readiness'?renderSquadReadiness(groups,people):`<p class="a31-chart-scope">${esc(apparatusLabel())} · ${esc(ageScope)} · ${esc(groupName(analyticsGroup))} · Selected gymnasts only</p>
      <div class="a31-squad-chart">${rows.map((r,i)=>`<button type="button" class="a31-squad-row${r.group===analyticsGroup?' is-selected':''}" data-analytics-group="${esc(r.group)}" aria-pressed="${r.group===analyticsGroup}" aria-label="${esc(groupName(r.group))}: ${number(r.value)} ${metric}, ${r.members.length} ${countNoun(r.group,r.members.length)}. Explore squad."${r.members.length?'':' disabled'}><span class="a31-chart-rank">${String(i+1).padStart(2,'0')}</span><span class="a31-chart-name"><strong>${esc(groupName(r.group))}</strong><small>${r.members.length} ${countNoun(r.group,r.members.length)} · ${number(r.all.average)} average points</small></span><span class="a31-comparison-track" aria-hidden="true"><i style="width:${r.value/max*100}%"></i></span><span class="a31-chart-value">${r.members.length?number(r.value):'—'}<small>${r.members.length?suffix:'no records'}</small></span></button>`).join('')}</div>
      <p class="chart-note">${analyticsComparison==='progress'?('Every skill in the selected '+apparatusLabel()+' programme counts equally, including all upgrades. Achieved counts halfway; Perfect counts fully.'):analyticsComparison==='average'?'Total league points divided by the number of gymnasts in each squad. Completion bonuses are included.':'The percentage of all available skills that are Achieved or Perfect.'} Every gymnast has the same available skills, so a larger squad does not get a size advantage. Choose a squad to update the selected view.</p>`}</section>`;
  }
  function renderAgePanels(people) {
    const groups=ageGroups();if(!groups.length)return '';
    const cohorts=groups.map(category=>({category,members:people.filter(g=>ageOf(g)===category.id)})).map(c=>({...c,stats:cohortStats(c.members)})).filter(c=>c.members.length);
    const unknown=people.filter(g=>ageOf(g)==='unknown').length;
    return `<section class="analytics-panel analytics-wide a31-age-panel"><div class="analytics-panel-head"><div><p class="eyebrow">Current progress · ${esc(data.londonYear?.()||new Date().getFullYear())}</p><h2>Progress by age</h2></div><span class="a31-panel-index" aria-hidden="true">04 / AGE GROUPS</span></div>${chartKey()}
      ${cohorts.length?`<div class="a31-age-chart">${cohorts.map(({category,members,stats})=>`<button type="button" class="a31-age-row age-cohort" data-analytics-age="${esc(category.id)}" aria-pressed="${analyticsAge===category.id}" aria-label="${esc(ageLabel(category))}: ${members.length} ${members.length===1?'gymnast':'gymnasts'}, ${number(stats.average)} average points, ${pct(stats.retained,stats.total)} percent of skills retained. Filter age group."><span class="a31-chart-name"><strong>${esc(category.name)}</strong><small>${esc(category.range)} · ${members.length} ${members.length===1?'gymnast':'gymnasts'}</small></span><span class="a31-age-bar">${stackedTrack(stats)}<small>${pct(stats.retained,stats.total)}% retained · ${pct(stats.perfect,stats.total)}% perfect</small></span><span class="a31-chart-value">${number(stats.average)}<small>avg points</small></span></button>`).join('')}</div>`:'<p class="v2-empty small">No current-year age groups are available in this view. Everyone remains included when All ages is selected.</p>'}
      <p class="chart-note">Compares all age groups in the selected squad${analyticsGymnast!=='all'?' for the selected gymnast':''}. Select a row to filter the other charts. Bars show the share of available skills, so group sizes are comparable. ${unknown?`${unknown} ${unknown===1?'gymnast has':'gymnasts have'} no age group recorded and ${unknown===1?'is':'are'} included in All ages only. `:''}A current snapshot, not an age target.</p></section>`;
  }
  const londonDayFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'});
  const chartDayFormat=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
  function londonDay(value=Date.now()) {
    const date=new Date(value);if(!Number.isFinite(date.getTime()))return '';
    const p=Object.fromEntries(londonDayFormat.formatToParts(date).map(part=>[part.type,part.value]));return `${p.year}-${p.month}-${p.day}`;
  }
  function dayNumber(day) {
    if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return null;
    const time=Date.parse(day+'T00:00:00Z');return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===day?time/DAY:null;
  }
  function weeklySeries(people) {
    const result=window.SWLAnalyticsCompare?.weekly(data,people,Date.now());
    const rows=result?.rows||Array.from({length:8},()=>({value:null,recorded:0,partial:false}));
    return {...result,rows,values:rows.map(row=>row.averageValue??null),known:rows.map(row=>row.value!==null),
      tracked:Boolean(data.state.weeklyProgress?.history),available:Boolean(result?.available),
      end:result?.end??dayNumber(londonDay()),memberCount:result?.memberCount??people.length,recordedCount:result?.recordedCount??0};
  }
  function renderMomentum(people) {
    if(apparatus()==='vault')return '';
    const series=weeklySeries(people),max=Math.max(1,...series.values.map(value=>Math.abs(value||0)));
    const dateLabel=day=>chartDayFormat.format(new Date(day*DAY));
    const range=i=>series.rows[i].label||`${dateLabel(series.end-(7-i)*7-6)}–${dateLabel(series.end-(7-i)*7)}`;
    const total=series.values[7],previous=series.values[6],delta=total!==null&&previous!==null&&!series.rows[7].partial&&!series.rows[6].partial?total-previous:null;
    const heading='<div class="analytics-panel-head"><div><p class="eyebrow">Floor · Eight seven-day windows</p><h2>Building momentum</h2></div><span class="analytics-symbol" aria-hidden="true">↗</span></div>';
    if(!series.available)return `<section class="analytics-panel momentum-panel a31-momentum">${heading}<p class="v2-empty small">No recorded Floor point history is available for this selection.</p></section>`;
    return `<section class="analytics-panel momentum-panel a31-momentum">${heading}<div class="momentum-total"><strong>${total===null?'—':number(total)}</strong><span>average Floor points per gymnast · latest 7 saved days<small>Through ${dateLabel(series.end)}</small>${delta!==null?`<small class="a31-delta${delta<0?' negative':''}">${delta>0?'+':''}${number(delta)} vs previous 7 days</small>`:''}</span></div><div class="a31-momentum-chart" role="img" aria-label="${esc('Average recorded Floor net points per gymnast, oldest to newest. '+series.values.map((n,i)=>range(i)+': '+(n!==null?number(n)+' net points per gymnast'+(series.rows[i].partial?', partial coverage':''):'no recorded history')).join('; '))}">${series.values.map((n,i)=>`<div class="a31-week${i===7?' is-current':''}" title="${esc(range(i)+': '+(n!==null?number(n)+' net points per gymnast'+(series.rows[i].partial?' · partial coverage':''):'no recorded history'))}"><strong>${n!==null?number(n):'—'}${series.rows[i].partial?'<span aria-hidden="true">*</span>':''}</strong><span class="a31-week-track" aria-hidden="true"><i style="grid-row:${n<0?2:1};align-self:${n<0?'start':'end'};height:${n?Math.max(3,Math.abs(n)/max*72):0}px" class="${n<0?'negative':''}"></i></span><small>${i===7?'Latest':dateLabel(series.end-(7-i)*7)}</small></div>`).join('')}</div><p class="chart-note">Recorded Floor gains and manual corrections divided by all ${series.memberCount} selected gymnasts. Each bar covers seven days, ending on the date below it; the latest window ends on the saved history date (${dateLabel(series.end)}). Gains sit above zero; reductions sit below. Missing history shows —.${series.rows.some(row=>row.partial)?' * Partial coverage: only recorded changes contribute, but everyone selected remains in the divisor. This is incomplete progress, not proof of zero progress.':''}${series.recordedCount<series.memberCount?' '+series.recordedCount+' of '+series.memberCount+' gymnasts have recorded history.':''}${series.stale?' No later history is present in this saved record.':''} Vault, renewals, automatic expiry and scoring-rule changes are excluded.</p></section>`;
  }
  function renderCategories(a) {
    return `<section class="analytics-panel a31-categories"><div class="analytics-panel-head"><div><p class="eyebrow">Where the strengths are</p><h2>Across the skills</h2></div><span class="analytics-symbol" aria-hidden="true">≋</span></div>${chartKey()}<div class="a31-category-chart">${a.categories.map(cat=>{const stats={perfect:cat.perfect,achieved:cat.achieved-cat.perfect,total:cat.total};return `<button type="button" data-analytics-category="${esc(cat.id)}" data-v2-focus="category-chart" aria-label="${esc(cat.name)}: ${cat.achieved} of ${cat.total} skills retained, ${cat.perfect} perfect. View full ${esc(cat.name)} standings."><span class="a31-category-label"><strong>${esc(cat.name)}</strong><b>${pct(cat.achieved,cat.total)}<small>%</small></b></span>${stackedTrack(stats)}<span class="a31-category-detail">${cat.achieved}/${cat.total} retained · ${cat.perfect} perfect<span aria-hidden="true">Standings ↗</span></span></button>`;}).join('')}</div><p class="chart-note">Purple is Achieved. Mint is Perfect. Every skill counts once, whatever its points. Select a category to see its full standings.</p></section>`;
  }
  function rankedPeople(people,category='overall',metric='points') {
    return people.map(g=>{
      const score=data.summary(g.id,category==='overall'?scoreCategory():category);
      const record=metric==='weekly'&&apparatus()!=='vault'?weeklySeries([g]).rows[7]:null;
      const weekly=record?.value??null;
      return {g,score,weekly,partial:record?.partial||false,value:metric==='weekly'?weekly:score.points};
    }).sort((a,b)=>Number(a.value===null)-Number(b.value===null)||(b.value??0)-(a.value??0)||a.g.name.localeCompare(b.g.name,'en-GB'));
  }
  function renderStandings(people,scope) {
    if(apparatus()==='vault'||!['overall',...scopedCategories().map(c=>c.id)].includes(analyticsRankCategory))analyticsRankCategory='overall';
    const tracked=apparatus()!=='vault'&&Boolean(data.state.weeklyProgress?.history&&typeof data.state.weeklyProgress.history==='object');
    if(!tracked)analyticsRankMetric='points';
    const weekly=analyticsRankMetric==='weekly',category=weekly?'overall':analyticsRankCategory,rows=rankedPeople(people,category,analyticsRankMetric),max=Math.max(1,...rows.map(r=>Math.abs(r.value||0)));
    const categoryName=category==='overall'?apparatusLabel()+' league':data.categories.find(c=>c.id===category)?.name;
    const standingRow=(r,i)=>`<div class="a31-standing-row${heatClass(r.g.id)?' '+heatClass(r.g.id):''}" role="listitem"><span class="a31-standing-rank">${i+1}</span><div class="a31-standing-identity"><span class="a31-standing-name"><button type="button" class="a31-standing-person" data-analytics-person="${esc(r.g.id)}" aria-label="Explore analytics for ${esc(r.g.name)}"><strong>${esc(r.g.name)} ${coachBadge(r.g)} ${fireBadge(r.g.id)}</strong></button>${achievementBadge(r.g)}</span><small>${esc(personGroups(r.g))}</small></div><span class="a31-standing-bar" aria-hidden="true"><i class="${r.value<0?'negative':''}" style="width:${Math.abs(r.value||0)/max*100}%"></i></span><span class="a31-standing-value${r.value<0?' negative':''}">${r.value===null?'—':(weekly&&r.value>0?'+':'')+number(r.value)}<small>${r.value===null?'no history':weekly?'net pts'+(r.partial?' · partial':''):'pts'}</small></span><button type="button" class="a31-open-profile" data-gymnast="${esc(r.g.id)}" data-v2-focus="standings-profile" aria-label="Open skills for ${esc(r.g.name)}">↗</button></div>`;
    return `<section class="analytics-panel analytics-wide a31-standings" id="analyticsStandings"><div class="analytics-panel-head"><div><p class="eyebrow">The whole field</p><h2>Every place. Every point.</h2></div><span class="a31-panel-index" aria-hidden="true">03 / STANDINGS</span></div>
      <div class="a31-standing-controls"><div class="a31-segments" role="group" aria-label="Standings category">${[{id:'overall',name:apparatusLabel()},...scopedCategories().filter(c=>apparatus()!=='vault'||c.id!=='vault')].map(c=>`<button type="button" data-analytics-category="${esc(c.id)}" data-v2-focus="standings" aria-pressed="${!weekly&&analyticsRankCategory===c.id}">${esc(c.name)}</button>`).join('')}</div><label>Order by<select id="analyticsRankMetric"><option value="points"${!weekly?' selected':''}>League points</option><option value="weekly"${weekly?' selected':''}${tracked?'':' disabled'}>Last 7 days · Floor net points</option></select></label></div>
      <p class="a31-chart-scope">${esc(scope)} · ${weekly?'Floor net points · latest 7 saved days'+(dayNumber(data.state.weeklyProgress?.day)!==null?' through '+chartDayFormat.format(new Date(dayNumber(data.state.weeklyProgress.day)*DAY)):''):esc(categoryName)} · highest to lowest</p>
      ${rows.length?`<div class="a31-standing-list" role="list">${rows.slice(0,10).map(standingRow).join('')}</div>${rows.length>10?`<details class="analytics-more-rows" data-analytics-disclosure="standings-more"><summary><span>Show all ${rows.length} gymnasts</span><span>Show fewer</span></summary><div class="a31-standing-list" role="list">${rows.slice(10).map((row,i)=>standingRow(row,i+10)).join('')}</div></details>`:''}`:'<p class="v2-empty small">No gymnasts match this view. Choose another squad with the Analysing menu.</p>'}
      <p class="chart-note">${weekly?'Includes saved gains and reductions across Floor skills only, ending on the saved history date. Vault points are not included. Each bar shows the size of the net change; reductions are rose-coloured. Missing history is shown as —; partial windows are labelled. ':'Uses the same scores as the league, including completion bonuses. '}Matching scores are ordered alphabetically. Select a name to explore their analytics, or ↗ to open their skills.</p></section>`;
  }
  function skillPriorities(people,{includeComplete=false,limit=10,scope=apparatus(),gate}={}) {
    if(!people.length)return [];
    if(gate===undefined){
      const context=data.view==='analytics'?analyticsGroup:directoryGroup;
      gate=people.length===1?tools.forGymnast(people[0],data,context):tools.forSquad(context,data);
      if(!gate&&people.every(g=>inGroup(g,'junior')))gate=tools.forSquad('junior',data);
    }
    return scopedSkills(scope).filter(s=>tools.allowed(gate,s.category,s.tier)).filter(skill=>skill.category==='vault'||(['rolls','acro','leaps'].includes(skill.category)&&['base','upgrade','pro'].includes(skill.tier))).map(skill=>{
      const complex=data.skills.filter(k=>k.category===skill.category&&k.tier===skill.tier);
      let achieved=0,perfect=0,nextPoints=0,minNextPoints=Infinity,availablePoints=0,bonusCount=0;
      people.forEach(g=>{
        const mark=data.mark(g.id,skill.id);if(mark>=1)achieved++;if(mark===2){perfect++;return;}
        const bonus=Number(mark===1&&complex.length===3&&complex.every(k=>k.id===skill.id||data.mark(g.id,k.id)===2));
        const gain=(data.skillScore?data.skillScore(skill,mark+1)-data.skillScore(skill,mark):Number(skill.points))+bonus;
        nextPoints=Math.max(nextPoints,gain);minNextPoints=Math.min(minNextPoints,gain);availablePoints+=gain;bonusCount+=bonus;
      });
      return {foundationMissing:window.SWLTrainingFocus?.foundationIds.includes(skill.id)?people.length-achieved:0,skill,achieved,perfect,total:people.length,target:achieved===people.length?'perfect':'achieved',nextPoints,minNextPoints:perfect===people.length?0:minNextPoints,availablePoints,bonusCount,toAchieve:people.length-achieved,toPerfect:achieved-perfect};
    }).filter(row=>includeComplete||row.perfect<row.total).sort((a,b)=>Number(b.foundationMissing>0)-Number(a.foundationMissing>0)||b.foundationMissing-a.foundationMissing||b.availablePoints-a.availablePoints||b.nextPoints-a.nextPoints||String(a.skill.name||a.skill.id).localeCompare(String(b.skill.name||b.skill.id),'en-GB')||a.skill.id.localeCompare(b.skill.id)).slice(0,limit);
  }
  function priorityMembers(people,skill) {
    const status=['Unticked','Achieved','Perfect'],symbols=['○','✓','✓✓'];
    return `<div class="v4-priority-members"><p class="v4-priority-help">${data.canEdit===false?'Scoring is locked. Unlock scoring at the top to update marks.':'Choose ○ Unticked, ✓ Achieved or ✓✓ Perfect. Changes save automatically.'} Order stays put until you close the skills.</p><ul class="v4-mark-list">${people.slice().sort((a,b)=>a.name.localeCompare(b.name,'en-GB')).map(g=>{
      const level=data.mark(g.id,skill.id),fresh=data.skillFreshness(g.id,skill.id);
      return `<li class="v4-mark-row level-${level}" data-priority-row="${esc(skill.id)}-${esc(g.id)}"><div class="v4-mark-person"><button type="button" data-gymnast="${esc(g.id)}" data-v2-focus="priority-${esc(skill.id)}" aria-label="Open skills for ${esc(g.name)}">${esc(g.name)} ${coachBadge(g)} ${fireBadge(g.id)}</button>${achievementBadge(g)}<small>${status[level]}${level===2&&fresh.due?' · renewal due':''}</small>${fresh.previouslyExpired?'<small class="previous-perfect" title="A previous Perfect mark expired">Previously Perfect</small>':''}</div><div class="v4-mark-controls" role="group" aria-label="${esc(skill.name||skill.id)} for ${esc(g.name)}">${status.map((label,value)=>`<button type="button" id="priority-mark-${esc(g.id)}-${esc(skill.id)}-${value}" class="v4-mark-button mark-${value}" data-priority-mark="${value}" data-priority-skill="${esc(skill.id)}" data-priority-gymnast="${esc(g.id)}" aria-label="${esc(g.name)} · ${esc(skill.name||skill.id)}: ${label}" aria-pressed="${level===value}" title="${label}"${data.canEdit===false?' disabled':''}><span aria-hidden="true">${symbols[value]}</span><span class="sr">${label}</span></button>`).join('')}</div></li>`;
    }).join('')}</ul></div>`;
  }
  function renderPriorities(people,scope) {
    const previousScope=priorityScope;
    const gate=tools.forSquad(analyticsGroup,data);
    priorityScope=JSON.stringify([apparatus(),analyticsGroup,analyticsAge,analyticsGymnast,gate?.stage,gate?.expanded,people.map(g=>g.id).sort()]);
    if(previousScope!==priorityScope)priorityShowMore=false;
    if(priorityPinned?.scope!==priorityScope)priorityPinned=null;
    const allRows=priorityPinned?skillPriorities(people,{includeComplete:true,limit:Infinity}):null;
    const rows=priorityPinned?priorityPinned.ids.map(id=>allRows.find(row=>row.skill.id===id)).filter(Boolean):skillPriorities(people);
    priorityRenderedIds=rows.map(row=>row.skill.id);
    return `<section class="analytics-panel analytics-wide a31-priorities" aria-labelledby="priorityTitle"><div class="analytics-panel-head"><div><p class="eyebrow">Your next training focus</p><h2 id="priorityTitle">Top skills to work on</h2></div><span class="a31-panel-index" aria-hidden="true">01 / FOCUS</span></div>
      <p class="a31-priority-scope">${esc(scope)} · ${people.length} ${countNoun(analyticsGroup,people.length)}${people.length?` · ${people.length===1?'Essentials first':'Essentials first'}`:''}</p>
      ${rows.length?`<ol id="analyticsPriorityList" class="a31-priority-list">${rows.slice(0,priorityShowMore?10:5).map(row=>{
        const {skill,achieved,perfect,total,target,availablePoints}=row,category=data.categories.find(c=>c.id===skill.category),tier=category?.tiers.find(t=>t[0]===skill.tier)?.[1]||skill.tier;
        return `<li class="v4-priority-entry" data-priority-skill="${esc(skill.id)}"><details data-priority-detail="${esc(skill.id)}" data-analytics-disclosure="priority-${esc(skill.id)}"><summary id="priority-summary-${esc(skill.id)}" class="a31-priority-row"><div class="a31-priority-skill"><h3>${esc(skill.name||skill.id)} ${data.starTag?.(skill)||''}</h3></div><span class="a51-priority-chevron" aria-hidden="true"><svg viewBox="0 0 20 20" fill="none" focusable="false"><path d="m5 7.5 5 5 5-5"/></svg></span></summary><div class="a51-priority-content${target==='perfect'?' is-polishing':''}"><div class="a51-priority-metrics"><div class="a31-priority-skill"><p>${esc(category?.name||skill.category)} · ${esc(tier)}</p><span class="a31-priority-gain">${perfect===total?'All Perfect':`+${number(availablePoints)} pts`} <small>${perfect===total?'complete':'available'}</small></span></div><div class="a31-priority-progress"><p class="a31-priority-count"><strong>${target==='perfect'?perfect:achieved}<span> / ${total}</span></strong><span>${target==='perfect'?'perfected':'achieved'}</span></p>${stackedTrack({perfect,achieved:achieved-perfect,total})}<p class="a31-priority-detail">${target==='perfect'?`${achieved} of ${total} achieved`:`${perfect} of ${total} perfected`}</p></div></div>${analyticsCompareGroup?window.SWLAnalyticsCompare?.renderSkill({...comparisonConfig(people,analyticsGymnast==='all'?groupName(analyticsGroup):people[0]?.name),skill})||'':''}${priorityMembers(people,skill)}</div></details></li>`;
      }).join('')}</ol>${rows.length>5?`<button type="button" id="analyticsPriorityMore" class="a31-priority-more" data-priority-more aria-expanded="${priorityShowMore}" aria-controls="analyticsPriorityList">${priorityShowMore?'Show less':'Show more'} <span>${priorityShowMore?'5 of '+rows.length:rows.length-5+' more skills'}</span></button>`:''}<p class="chart-note">Unachieved essentials first, then the points available from each gymnast’s next mark.</p>`:`<p class="v2-empty small" role="status">${people.length?'Every included skill is Perfect for this selection. A complete set.':'No gymnasts match this view. Choose another squad with the Analysing menu.'}</p>`}
      <p class="a31-priority-includes">${apparatus()==='vault'?'Run and vault skills.':apparatus()==='combined'?'Rolls, acro, leaps &amp; vault · Handstands excluded.':'Rolls, acro &amp; leaps · Handstands excluded.'}</p></section>`;
  }
  function analyticsDisclosure(id,title,description,content) {
    const lazy=typeof content==='function';
    if(lazy)lazyAnalytics.set(id,content);
    const markup=lazy?(openAnalytics.has(id)?content():''):content;
    if(!lazy&&!markup)return '';
    return `<details class="analytics-panel analytics-wide a31-disclosure" data-analytics-disclosure="${id}"${openAnalytics.has(id)?' open':''}><summary><span><span class="a31-disclosure-title">${esc(title)}</span><span class="a31-disclosure-description">${esc(description)}</span></span><span class="a31-disclosure-icon" aria-hidden="true">+</span></summary><div class="a31-disclosure-content">${markup||''}</div></details>`;
  }
  function directorySelectionIds() {
    const ids=window.SWLDirectorySelection?.ids()||[];
    return [...new Set(ids)].filter(id=>!data?.hasLoaded||data.gymnasts.some(g=>g.id===id));
  }
  function analyticsSquadOptions(groups) {
    return [{id:'all',name:'All squads'},{id:'floor',name:'All floor & vault'},{id:'afternoon',name:'All Saturday afternoon floor & vault'},{id:'senior',name:'All senior squads'},{id:'junior',name:'All junior squads'},...groups.map(id=>({id,name:groupName(id)})),{id:'overall',name:'Overall · all squads + coaches'}];
  }
  function comparisonPeople() {
    return analyticsCompareGroup?data.gymnasts.filter(g=>inGroup(g,analyticsCompareGroup)&&(analyticsAge==='all'||ageOf(g)===analyticsAge)):[];
  }
  function comparisonConfig(people,label) {
    return {primaryPeople:people,primaryLabel:label,comparisonPeople:comparisonPeople(),comparisonLabel:groupName(analyticsCompareGroup)+(analyticsAge==='all'?'':' · '+ageLabel(ageGroups().find(c=>c.id===analyticsAge))),comparisonId:analyticsCompareGroup,globalComparison:true,data,apparatus:apparatus(),rankCategory:analyticsRankCategory,rankMetric:analyticsRankMetric,priorities:skillPriorities};
  }
  function withComparison(panel,markup,people,label) {
    if(!markup||!analyticsCompareGroup||panel==='priorities'||(panel==='squads'&&analyticsComparison==='readiness'))return markup;
    const content=window.SWLAnalyticsCompare?.render({...comparisonConfig(people,label),panel})||'';
    if(!content)return markup;
    if(panel==='squads')return markup.replace('</section>',content+'</section>');
    if(panel==='overview')return content;
    const titleEnd=markup.indexOf('</h2></div>');
    const position=titleEnd<0?0:markup.indexOf('</div>',titleEnd+11)+6;
    if(panel==='standings'){
      const listStart=markup.indexOf('<div class="a31-standing-list"');
      const emptyStart=markup.indexOf('<p class="v2-empty');
      const end=listStart>=0?listStart:emptyStart>=0?emptyStart:position;
      return markup.slice(0,end)+content+'</section>';
    }
    return markup.slice(0,position)+content+'</section>';
  }
  function renderAnalytics() {
    if(!data)return;
    analytics.querySelectorAll('details[data-analytics-disclosure]').forEach(details=>{if(lazyAnalytics.has(details.dataset.analyticsDisclosure)){if(details.open)openAnalytics.add(details.dataset.analyticsDisclosure);else openAnalytics.delete(details.dataset.analyticsDisclosure);}});
    lazyAnalytics.clear();
    analytics.querySelectorAll('[data-analytics-apparatus]').forEach(button=>{button.setAttribute('aria-pressed',String(button.dataset.analyticsApparatus===apparatus()));button.disabled=!data.hasLoaded;});
    const groups=groupOptions();if(data.hasLoaded&&!['all','floor','afternoon','senior','junior','overall','selection'].includes(analyticsGroup)&&!groups.includes(analyticsGroup))analyticsGroup='all';
    window.SWLSquadThemes?.mount(analytics,analyticsGroup,groupName(analyticsGroup));
    if(analyticsAge!=='all'&&!ageGroups().some(c=>c.id===analyticsAge))analyticsAge='all';
    analyticsSelectedIds=analyticsSelectedIds.filter(id=>!data.hasLoaded||data.gymnasts.some(g=>g.id===id));
    const squadPeople=data.gymnasts.filter(g=>analyticsGroup==='selection'?analyticsSelectedIds.includes(g.id):inGroup(g,analyticsGroup));
    const comparisonGroups=groups.filter(group=>group!=='coaches'||['coaches','overall','selection'].includes(analyticsGroup));
    const candidates=squadPeople.filter(g=>analyticsAge==='all'||ageOf(g)===analyticsAge);
    if(analyticsGymnast!=='all'&&!candidates.some(g=>g.id===analyticsGymnast))analyticsGymnast='all';
    const squadSelect=analytics.querySelector('#analyticsGroup'),selectedIds=directorySelectionIds();
    const squadOptions=analyticsSquadOptions(groups);
    if(selectedIds.length||analyticsGroup==='selection')squadOptions.unshift({id:'selection',name:'Selected gymnasts ('+(analyticsGroup==='selection'?analyticsSelectedIds.length:selectedIds.length)+')'});
    commitHTML(squadSelect,squadOptions.map(option=>`<option value="${esc(option.id)}">${esc(option.name)}</option>`).join(''));
    squadSelect.value=analyticsGroup;squadSelect.disabled=!data.hasLoaded;tools.bindSquads(squadSelect);
    const personSelect=analytics.querySelector('#analyticsGymnast');
    const pHTML='<option value="all">All gymnasts in this view</option>'+candidates.slice().sort((a,b)=>a.name.localeCompare(b.name,'en-GB')).map(g=>`<option value="${esc(g.id)}">${esc(g.name)}${isCoach(g)?' · Coach':''}</option>`).join('');
    commitHTML(personSelect,pHTML);personSelect.value=analyticsGymnast;personSelect.disabled=!data.hasLoaded;
    const directoryDefault=selectedIds.length?'selection':directoryGroup;
    const exploring=analyticsGroup!==directoryDefault||analyticsAge!=='all'||analyticsGymnast!=='all';
    analytics.querySelector('#analyticsSquadScope').textContent=groupName(analyticsGroup)+(analyticsAge==='all'?'':' · '+ageLabel(ageGroups().find(c=>c.id===analyticsAge)));
    analytics.querySelector('#analyticsScopeOrigin').textContent=analyticsGroup!==directoryGroup||analyticsAge!=='all'?'Exploring':'Squad from Gymnasts';
    const drilldown=analytics.querySelector('#analyticsDrilldown');drilldown.hidden=!exploring;
    drilldown.querySelector('[data-analytics-reset]').textContent='Back to '+(selectedIds.length?'selected gymnasts':groupName(directoryGroup));
    const host=analytics.querySelector('#analyticsContent');if(!data.hasLoaded){analytics.querySelector('#analyticsCompareGroup').disabled=true;commitHTML(analytics.querySelector('#analyticsComparisonSummary'),'');commitHTML(host,'<p class="v2-empty" role="status">Loading your training picture…</p>');return;}
    const people=candidates.filter(g=>analyticsGymnast==='all'||g.id===analyticsGymnast);
    let aggregated;const getAggregate=()=>aggregated||(aggregated=aggregate(people));
    const scope=analyticsGymnast==='all'?(analyticsGroup==='all'?'All squads':analyticsGroup==='senior'?'All senior squads':analyticsGroup==='overall'?'Overall · all squads + coaches':groupName(analyticsGroup)):people[0]?.name;
    const ageScope=analyticsAge==='all'?'All ages':ageLabel(ageGroups().find(c=>c.id===analyticsAge)),fullScope=apparatusLabel()+' · '+scope+' · '+ageScope;
    const cohortPeople=squadPeople.filter(g=>analyticsGymnast==='all'||g.id===analyticsGymnast);
    const overview=()=>{const a=getAggregate(),c=a.counts;return `<div class="analytics-wide a31-selected-scope"><div><p class="analytics-scope${analyticsGymnast!=='all'&&heatClass(analyticsGymnast)?' '+heatClass(analyticsGymnast):''}">${esc(scope)} ${analyticsGymnast!=='all'?coachBadge(people[0])+' '+fireBadge(analyticsGymnast)+' '+achievementBadge(people[0]):''}<span>· ${esc(ageScope)} · ${people.length} ${countNoun(analyticsGroup,people.length)}</span></p></div>${analyticsGymnast!=='all'?`<button type="button" class="quiet" data-gymnast="${esc(analyticsGymnast)}">Open skills ↗</button>`:''}</div>
      <div class="analytics-stat-grid analytics-wide a31-stats"><article><span>Average points</span><strong>${number(people.length?c.points/people.length:0)}</strong><p>Per ${analyticsGroup==='coaches'?'coach':'gymnast'} in this view</p></article><article><span>Skills retained</span><strong>${pct(c.achieved+c.perfect,a.total)}<small>%</small></strong><p>${c.achieved+c.perfect} of ${a.total} available skills</p></article><article><span>Perfect marks</span><strong>${c.perfect}</strong><p>${pct(c.perfect,a.total)}% of available skills</p></article><article><span>League points</span><strong>${number(c.points)}</strong><p>Combined points in this view</p></article></div>
      ${!people.length?'<p class="v2-empty analytics-wide" role="status">No gymnasts match this view. Choose another squad with the Analysing menu.</p>':''}`;};
    const progressPerson=analyticsGymnast!=='all'?people[0]:null;
    const progressCategory=apparatus()==='vault'?'vault':'overall';
    const panelOptions=analyticsSquadOptions(comparisonGroups).filter(option=>option.id!==analyticsGroup||analyticsGymnast!=='all');
    if(!panelOptions.some(option=>option.id===analyticsCompareGroup))analyticsCompareGroup='';
    const compareSelect=analytics.querySelector('#analyticsCompareGroup');
    commitHTML(compareSelect,'<option value="">No comparison</option>'+panelOptions.map(option=>`<option value="${esc(option.id)}">${esc(option.name)}</option>`).join(''));
    compareSelect.value=analyticsCompareGroup;compareSelect.disabled=false;tools.bindSquads(compareSelect);
    const primaryLabel=scope+(analyticsAge==='all'?'':' · '+ageScope);
    commitHTML(analytics.querySelector('#analyticsComparisonSummary'),analyticsCompareGroup?window.SWLAnalyticsCompare?.renderOverview(comparisonConfig(people,primaryLabel))||'':'');
    const progressChart=()=>progressPerson&&!analyticsCompareGroup?window.SWLGymnastProgress?.render({person:progressPerson,progress:data.state.weeklyProgress,currentPoints:data.confirmedPoints?.(progressPerson.id,progressCategory)??data.summary(progressPerson.id,progressCategory).points,days:progressRange,apparatus:apparatus()})||'':window.SWLGymnastProgress?.renderGroup?.({people,label:primaryLabel,comparisonPeople:analyticsCompareGroup?comparisonPeople():null,comparisonLabel:analyticsCompareGroup?groupName(analyticsCompareGroup)+(analyticsAge==='all'?'':' · '+ageScope):'',comparisonId:analyticsCompareGroup,hideComparisonControl:true,progress:data.state.weeklyProgress,days:progressRange,apparatus:apparatus()})||'';
    const compare=(panel,markup,primary=people)=>withComparison(panel,markup,primary,primaryLabel);
    const primaryGroups=comparisonGroups.filter(group=>people.some(g=>inGroup(g,group)));
    commitHTML(host,`<div class="analytics-grid a31-grid">${window.SWLProfileGoals?.analyticsHTML({people,label:primaryLabel,plan:analyticsGoalPlan,order:analyticsGoalOrder,mark:data.mark,goalMarks:data.state.goalMarks,compare:Boolean(analyticsCompareGroup),comparisonPeople:comparisonPeople(),comparisonLabel:groupName(analyticsCompareGroup)})||''}${compare('standings',renderStandings(people,fullScope))}${analyticsDisclosure('squad-progress','Squad progress','Compare skills and competition readiness',()=>compare('squads',renderSquadComparison(primaryGroups,people)))}
      ${analyticsDisclosure('overview','Exploring below','Totals and averages for your selected view',()=>compare('overview',overview()))}
      ${analyticsDisclosure('categories','Across the skills','Compare progress across the skill categories',()=>compare('categories',renderCategories(getAggregate())))}
      ${analyticsDisclosure('momentum','Building momentum · Floor','Explore Floor point changes over eight weeks',()=>compare('momentum',renderMomentum(people)))}
      ${analyticsDisclosure('ages','Progress by age','Compare progress across age groups',()=>compare('ages',renderAgePanels(people)))}
      ${analyticsDisclosure('personal-progress','Points over time',progressPerson?'Explore this gymnast’s recorded Floor gains':'Average progress per gymnast · compare squads',progressChart)}${analyticsDisclosure('priorities','Top skills to work on','Your next training focus',()=>renderPriorities(people,fullScope))}</div>`);
    window.SWLInteractionPolish?.refresh(analytics);
  }
  function resetAnalytics() {priorityPinned=null;priorityShowMore=false;analyticsCompareGroup='';analyticsSelectedIds=[];analyticsGroup='all';analyticsGymnast='all';analyticsAge='all';analyticsComparison='progress';analyticsRankCategory='overall';analyticsRankMetric='points';}
  function setDirectoryGroup(group,{explicit=false}={}) {
    // An explicit start-screen choice supersedes the last session's squad.
    if(directoryGroupChosen&&!explicit)return;
    if(typeof group!=='string'||!group.length||group.length>256)return;
    if(explicit){
      const search=directory?.querySelector('#directorySearch');
      if(search)search.value='';
      const box=directory?.querySelector('#nameSearchBox');
      if(box)box.hidden=true;
      directory?.querySelector('#findName')?.setAttribute('aria-expanded','false');
      const panel=directory?.querySelector('#squadCircuit');
      if(panel)panel.hidden=true;
      directory?.querySelector('#circuitButton')?.setAttribute('aria-expanded','false');
      const options=directory?.querySelector('#directoryFilters');
      if(options)options.open=false;
      circuitPinned=null;analyticsGoalPlan='';resetDirectoryOrder();
    }
    rememberDirectoryGroup(group);
    if(viewIsVisible('directory',directory))renderDirectory();
  }
  function analyticsFromDirectory() {resetAnalytics();analyticsSelectedIds=directorySelectionIds();analyticsGroup=analyticsSelectedIds.length?'selection':directoryGroup;analyticsDirectoryGroup=directoryGroup;analyticsDirectorySelection=JSON.stringify(analyticsSelectedIds.slice().sort());}
  function syncAnalyticsDirectory(force=false) {const selected=JSON.stringify(directorySelectionIds().sort());if(!force&&analyticsDirectoryGroup===directoryGroup&&analyticsDirectorySelection===selected)return false;analyticsFromDirectory();return true;}
  function selectGymnast(id) {analyticsDirectoryGroup=directoryGroup;priorityPinned=null;analyticsGroup=isCoach(data?.gymnasts.find(g=>g.id===id))?'coaches':'all';analyticsAge='all';analyticsGymnast=id;}
  function showGymnastInDirectory() {
    // Opening any profile must not replace the coach’s working directory squad.
  }
  function renderPersonalInsights(host,gymnastId) {
    const gate=tools.forGymnast(data.gymnasts.find(g=>g.id===gymnastId),data,directoryGroup);
    const scoped=gate?{...data,skills:data.skills.filter(k=>tools.allowed(gate,k.category,k.tier))}:data;
    return window.SWLProfileInsights?.render(host,{gymnastId,data:scoped,priorities:skillPriorities});
  }
  const capturePersonalInsights=host=>window.SWLProfileInsights?.capture(host);
  const restorePersonalInsights=(host,state)=>window.SWLProfileInsights?.restore(host,state);
  window.SWLV2=Object.freeze({directoryKey:()=>directoryGroup,analyticsKey:()=>analyticsGroup,mount,render,enterDirectory,selectGymnast,resetAnalytics,analyticsFromDirectory,syncAnalyticsDirectory,showGymnastInDirectory,setDirectoryGroup,renderPersonalInsights,capturePersonalInsights,restorePersonalInsights,renderProfileInsights:renderPersonalInsights,captureProfileInsights:capturePersonalInsights,restoreProfileInsights:restorePersonalInsights});
})();
