/* Cohort choices and junior training visibility. No marks are changed here. */
(() => {
  'use strict';
  const make=(tag,cls,text)=>{
    const node=document.createElement(tag);
    node.className=cls;
    if(text!==undefined)node.textContent=text;
    return node;
  };
  const juniorKey=key=>/Junior Squad$/i.test(key);
  const isJunior=key=>key==='junior'||juniorKey(key);
  const weekday=key=>['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].findIndex(day=>key.startsWith(day));
  const broad={all:'All squads',junior:'Junior squads',floor:'Floor & vault',senior:'Senior squads',afternoon:'Saturday afternoon'};
  function openSquads(select,trigger) {
    const options=Array.from(select.options).filter(o=>!o.disabled);
    const modal=make('dialog','squad-sheet');
    const header=make('header','squad-sheet-head');
    const title=make('h2','',select.id==='analyticsCompareGroup'?'Compare with':'Choose squad');
    title.id='squadSheetTitle';title.tabIndex=-1;title.autofocus=true;
    modal.setAttribute('aria-labelledby',title.id);
    const close=make('button','sheet-close','×');
    close.type='button';close.setAttribute('aria-label','Close squad picker');
    close.addEventListener('click',()=>modal.close());
    header.append(title,close);modal.append(header);
    const list=make('div','squad-sheet-list');
    modal.append(list);
    function section(heading,style,rows) {
      if(!rows.length)return;
      const box=make('section','squad-band '+style);
      if(heading)box.append(make('h3','',heading));
      for(const option of rows) {
        const id=option.value;
        const name=broad[id]||option.textContent;
        const pick=make('button','squad-pick');
        pick.type='button';pick.dataset.pickSquad=id;
        const selected=select.value===id;
        pick.setAttribute('aria-pressed',String(selected));
        const compactName=style==='individual'?name
          .replace(/^(.*)[’']s (Monday|Tuesday|Friday|Saturday) junior squad$/i,'$1 · $2')
          .replace(/(?:[’']s| ·) senior squad$/i,'')
          .replace(/(?:[’']s| ·) (Saturday )?(morning|afternoon) floor (?:&|and) vault$/i,(_,day,time)=>' · '+(time.toLowerCase()==='morning'?'Sat AM':'Sat PM'))
          .replace(/(?:[’']s| ·) floor (?:&|and) vault$/i,''):name;
        pick.setAttribute('aria-label',name);
        pick.append(make('span','squad-pick-title',compactName));
        if(selected){
          const check=make('span','squad-check','✓');
          check.setAttribute('aria-hidden','true');pick.append(check);
        }
        pick.addEventListener('click',()=>{
          modal.close();
          if(select.value===id||![...select.options].some(o=>o.value===id))return;
          select.value=id;
          select.dispatchEvent(new Event('change',{bubbles:true}));
        });
        box.append(pick);
      }
      list.append(box);
    }
    const matches=keys=>keys.map(key=>options.find(o=>o.value===key)).filter(Boolean);
    section('','all-squads',matches(['all']));
    section('','other-choices',matches(['','selection']));
    section('Programmes','programmes',matches(['junior','floor','senior','afternoon']));
    const individual=options.filter(o=>!(o.value in broad)&&!['','selection','coaches','overall'].includes(o.value));
    const senior=['Marx','Dan','Isabella'];
    section('Junior squads','individual',individual.filter(o=>juniorKey(o.value)).sort((a,b)=>weekday(a.value)-weekday(b.value)));
    section('Floor & vault','individual',individual.filter(o=>/floor.*vault/i.test(o.value)).sort((a,b)=>Number(/Afternoon/.test(a.value))-Number(/Afternoon/.test(b.value))||a.label.localeCompare(b.label)));
    section('Senior squads','individual',matches(senior));
    section('Other','other-choices',[...individual.filter(o=>!senior.includes(o.value)&&!juniorKey(o.value)&&!/floor.*vault/i.test(o.value)),...matches(['coaches','overall'])]);
    modal.addEventListener('click',event=>{if(event.target===modal)modal.close();});
    modal.addEventListener('close',()=>{
      modal.remove();
      trigger.setAttribute('aria-expanded','false');
      if(trigger.isConnected)trigger.focus({preventScroll:true});
    },{once:true});
    document.body.append(modal);trigger.setAttribute('aria-expanded','true');
    modal.showModal();title.focus({preventScroll:true});
  }
  function bindSquads(select) {
    // The native field remains the single source of truth for other app tools.
    let trigger=document.getElementById(select.id+'Button');
    const directory=select.id==='directoryGroups';
    if(!trigger) {
      trigger=make('button',directory?'squad-banner-trigger':'squad-field-trigger');
      trigger.id=select.id+'Button';trigger.type='button';
      trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-expanded','false');
      select.tabIndex=-1;select.classList.add('squad-value');select.setAttribute('aria-hidden','true');
      const label=select.closest('label')||document.querySelector('label[for="'+select.id+'"]');
      if(label)label.htmlFor=trigger.id;
      select.after(trigger);
      trigger.addEventListener('click',()=>openSquads(select,trigger));
    }
    const current=select.selectedOptions[0]?.textContent||'Choose squad';
    const prefix=select.id==='analyticsCompareGroup'?'Compare with':select.id==='analyticsGroup'?'Analysing':'Choose squad';
    trigger.setAttribute('aria-label',prefix+' · '+current);
    if(!directory&&trigger.textContent!==current)trigger.textContent=current;
    trigger.disabled=select.disabled;
  }

  const overrides=new Set();
  const inJunior=g=>(g.squads||[g.coach]).filter(juniorKey);
  const allowed=(gate,category,tier)=>!gate||category==='vault'||(category!=='handstands'&&(gate.expanded||tier==='base'||(tier==='upgrade'&&gate.stage>=1)||(tier==='pro'&&gate.stage===2)));
  const showNumber=n=>n.toLocaleString('en-GB',{maximumFractionDigits:1});
  function forSquad(key,data) {
    if(!isJunior(key)||!data?.hasLoaded)return null;
    const members=data.gymnasts.filter(g=>data.inGroup(g,key));
    if(!members.length)return null;
    const totals={};
    for(const tier of ['base','upgrade']){
      const skills=data.skills.filter(s=>s.tier===tier&&['rolls','acro','leaps'].includes(s.category));
      const target=members.length*skills.reduce((sum,s)=>sum+data.skillScore(s,1),0);
      let points=0;
      for(const g of members){
        const perfect={};
        for(const skill of skills){
          const m=data.mark(g.id,skill.id);
          points+=data.skillScore(skill,m);
          if(m===2)perfect[skill.category]=(perfect[skill.category]||0)+1;
        }
        points+=Object.values(perfect).filter(n=>n===3).length;
      }
      totals[tier]={target,points};
    }
    const met=t=>totals[t].target>0&&totals[t].points>=totals[t].target;
    const stage=!met('base')?0:!met('upgrade')?1:2;
    return {key,stage,expanded:overrides.has(key),...totals[stage?'upgrade':'base']};
  }
  function forGymnast(g,data,context) {
    if(!g)return null;
    const groups=inJunior(g);
    if(!groups.length)return null;
    if(isJunior(context)&&data.inGroup(g,context))return forSquad(context,data);
    if(groups.length<(g.squads?.length||1))return null;
    return groups.map(k=>forSquad(k,data)).filter(Boolean).sort((a,b)=>(b.expanded-a.expanded)||b.stage-a.stage)[0]||null;
  }
  function mountProgress(host,gate,update) {
    if(!host)return;
    const signature=JSON.stringify(gate);
    if(host.dataset.progressKey===signature)return;
    host.dataset.progressKey=signature;
    const hasFocus=host.contains(document.activeElement);
    host.replaceChildren();host.hidden=!gate||gate.stage===2;
    if(host.hidden)return;
    const {points,target,stage,expanded,key}=gate;
    const track=make('div','step-track');
    const top=make('div','step-label');
    top.append(make('b','',stage?'Pro upgrades':'Upgrades'),make('span','',showNumber(points)+' / '+showNumber(target)+(stage?' upgrade pts':' basic pts')));
    const bar=make('div','step-bar');
    const fill=make('i','');fill.style.width=Math.min(100,100*points/target)+'%';bar.append(fill);
    track.append(top,bar);
    const control=make('button','step-action',expanded?'Use squad level':'Show all');
    control.type='button';
    control.setAttribute('aria-label',expanded?'Use squad level':'Show all junior complexes');
    control.setAttribute('aria-pressed',String(expanded));
    control.addEventListener('click',()=>{
      if(expanded)overrides.delete(key);else overrides.add(key);
      update();
    });
    host.append(track,control);
    if(hasFocus)control.focus({preventScroll:true});
  }
  window.SWLSquadTools=Object.freeze({bindSquads,forSquad,forGymnast,isJunior,allowed,mountProgress});
})();
