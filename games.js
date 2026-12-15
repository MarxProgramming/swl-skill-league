(() => {
  'use strict';
  let root, options, current = null, active = false, lobby, arena, stage, title, cards, ratingsApi, ratingsSummary = {}, pendingCount = 0, sortMode = 'hottest', liveRating, livePlays, liveHot, cardsSignature = '';
  const sortButtons = [];
  const ratingButtons = [];
  const mounted = new Map(), controllers = new Map();
  let handoff;
  const descriptions = [
    {id:'wheel',name:'Conditioning wheel',tag:'Whole squad',description:'Spin for a challenge. Good rounds remove it, okay rounds halve it and tough rounds add another.',module:'SWLWheel'},
    {id:'team',name:'Team Challenge',tag:'2–5 teams',description:'Draw a floor challenge and take ten seconds to earn teamwork stars. Four rounds per team.',module:'SWLTeam'},
    {id:'shuffle',name:'Skill Shuffle',tag:'2–5 teams',description:'Draw a skill and nominate a gymnast from each team. The best attempt wins a point.',module:'SWLSkillShuffle'},
    {id:'stickit',name:'Stick It',tag:'2–5 teams',description:'Draw a jump or combination. The next gymnast in each line competes for the cleanest landing.',module:'SWLStickIt'},
    {id:'draft',name:'Team Skill Draft',tag:'2–4 equal teams',description:'Pick your best gymnast for each skill. Each gymnast competes once, so choose carefully.',module:'SWLTeamSkillDraft'},
    {id:'letters',name:'Letter Duel',tag:'2–5 teams',description:'Draw a letter. The next gymnast in each line performs a skill starting with that letter.',module:'SWLLetterDuel'},
    {id:'handstand',name:'Handstand Timer',tag:'2–5 teams',description:'Time individual turns or whole groups. The team with the longest combined hold wins.',module:'SWLHandstand'},
    {id:'addon',name:'Add-On',tag:'2–5 teams',description:'Add one skill each turn, then perform the whole routine. The highest average wins.',module:'SWLAddOn'},
  ];
  function node(tag, className, text) { const el=document.createElement(tag); if(className)el.className=className; if(text!==undefined)el.textContent=text; return el; }

  // Compact illustrations share the card's ink and accent colours.
  const artwork = {
    shuffle: `
      <g transform="rotate(-17 80 94)">
        <rect x="40" y="35" width="92" height="122" rx="15" fill="#4c377b" stroke="#9777e9" stroke-width="3"/>
        <rect x="47" y="42" width="78" height="108" rx="10" stroke="#b694ff" stroke-opacity=".45" stroke-width="2"/>
      </g>
      <g transform="rotate(11 104 93)">
        <rect class="game-art-depth" x="67" y="28" width="95" height="126" rx="16"/>
        <rect class="game-art-face" x="65" y="22" width="95" height="126" rx="16"/>
        <rect x="72" y="29" width="81" height="112" rx="11" stroke="white" stroke-opacity=".5" stroke-width="2"/>
        <path d="m112 53 10 20 22 3-16 16 4 22-20-11-20 11 4-22-16-16 22-3Z" fill="#392660"/>
        <path d="m84 36 5 7-5 7-5-7Zm57 83 5 7-5 7-5-7Z" fill="#513576"/>
      </g>`,
    handstand: `
      <path d="M93 18v13m-12-15h24M145 41l8-10m-5-4 11 9" stroke="currentColor" stroke-width="9"/>
      <circle class="game-art-depth" cx="96" cy="98" r="67"/>
      <circle class="game-art-face" cx="93" cy="93" r="67"/>
      <circle cx="93" cy="93" r="57" fill="#152737" stroke="#f3ffdb" stroke-width="2"/>
      <circle cx="93" cy="93" r="49" stroke="currentColor" stroke-width="4" pathLength="60" stroke-dasharray=".15 2.35" opacity=".55"/>
      <path d="M93 44a49 49 0 0 1 49 49" stroke="white" stroke-width="4"/>
      <path d="m93 93 25-27" stroke="currentColor" stroke-width="7"/>
      <circle cx="93" cy="93" r="9" fill="#152737" stroke="#e3fb9f" stroke-width="5"/>
      <path d="M74 122h38" stroke="currentColor" stroke-width="5"/>`,
    team: `
      <path d="M57 51H26q0 48 45 48m59-48h30q0 48-45 48" stroke="#bd7736" stroke-width="11"/>
      <path d="M56 48H24q1 46 45 46m61-46h29q0 46-45 46" stroke="#ffda8d" stroke-width="7"/>
      <path d="M92 96v37" stroke="#edab48" stroke-width="16"/>
      <path d="M87 102v30" stroke="#ffdf9d" stroke-width="5"/>
      <path class="game-art-depth" d="M47 36h93q-4 80-46 80T47 36Z"/>
      <path class="game-art-face" d="M45 32h93q-4 78-46 78T45 32Z"/>
      <path d="M42 33h100" stroke="#fff0bf" stroke-width="7"/>
      <path d="M58 43q1 22 11 36" stroke="#fff7c2" stroke-width="5"/>
      <path d="m92 44 7 14 15 2-11 11 3 16-14-8-14 8 3-16-11-11 15-2Z" fill="#89521f"/>
      <rect x="56" y="131" width="76" height="24" rx="8" fill="#442d29" stroke="#ce8a40" stroke-width="3"/>
      <path d="M68 128h48m-35 15h22" stroke="#ffce77" stroke-width="6"/>`,
    wheel: `
      <circle class="game-art-depth" cx="95" cy="103" r="68"/>
      <circle class="game-art-face" cx="93" cy="99" r="69"/>
      <circle cx="93" cy="99" r="60" fill="#282340" stroke="#332849" stroke-width="4"/>
      <g transform="translate(93 99)" stroke="#231d37" stroke-width="2">
        <path d="M0 0 -22-54a58 58 0 0 1 44 0Z" fill="#bebaef"/>
        <path d="M0 0 22-54a58 58 0 0 1 32 32Z" fill="#7558b2"/>
        <path d="M0 0 54-22a58 58 0 0 1 0 44Z" fill="#d5fa70"/>
        <path d="M0 0 54 22a58 58 0 0 1-32 32Z" fill="#694da4"/>
        <path d="M0 0 22 54a58 58 0 0 1-44 0Z" fill="#ffc583"/>
        <path d="M0 0-22 54a58 58 0 0 1-32-32Z" fill="#7455b2"/>
        <path d="M0 0-54 22a58 58 0 0 1 0-44Z" fill="currentColor"/>
        <path d="M0 0-54-22a58 58 0 0 1 32-32Z" fill="#594866"/>
      </g>
      <circle cx="93" cy="99" r="18" fill="#2a2140" stroke="currentColor" stroke-width="3"/>
      <path d="m96 87-10 14h7l-3 10 11-15h-7Z" fill="#fcf0b6"/>
      <path d="M82 18h22L93 41Z" fill="#f9f8ff" stroke="#252039" stroke-width="3"/>`,
    stickit: `
      <g transform="rotate(-7 94 94)">
        <path d="M95 160c42 0 77-10 77-23 0-14-33-24-77-24s-76 10-76 24c0 13 34 23 76 23Z" fill="#282947" stroke="currentColor" stroke-opacity=".45" stroke-width="3"/>
        <ellipse cx="94" cy="137" rx="53" ry="14" stroke="currentColor" stroke-width="4"/>
        <ellipse cx="94" cy="137" rx="29" ry="7" fill="currentColor"/>
        <path class="game-art-depth" d="m33 82 20-21 29 26 58-60 19 23-76 79Z"/>
        <path class="game-art-face" d="m31 74 20-21 29 26 58-60 19 23-76 79Z"/>
        <path d="m36 74 15-16 26 24m6-1 54-56" stroke="#edffff" stroke-width="3"/>
      </g>`,
    letters: `
      <g transform="rotate(13 101 96)">
        <rect x="59" y="34" width="105" height="117" rx="21" stroke="#876fc6" stroke-width="3" fill="#443571"/>
        <rect x="65" y="40" width="93" height="104" rx="16" stroke="#bdb4f9" stroke-width="2" opacity=".45"/>
      </g>
      <g transform="rotate(-10 88 94)">
        <rect class="game-art-depth" x="27" y="37" width="114" height="115" rx="21"/>
        <rect class="game-art-face" x="26" y="29" width="114" height="115" rx="21"/>
        <rect x="32" y="35" width="102" height="103" rx="16" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>
        <path d="m46 119 26-66h20l26 66H99l-4-12H69l-4 12Zm28-26h16l-8-23Z" fill="#45234b" fill-rule="evenodd"/>
      </g>`,
    draft: `
      <g transform="rotate(-15 88 90)">
        <rect x="35" y="37" width="86" height="112" rx="14" fill="#33345a" stroke="#a29cec" stroke-width="3"/>
        <path d="M46 60h27m-27 10h17" stroke="#b8b9ff" stroke-width="4"/>
      </g>
      <g transform="rotate(8 107 90)">
        <rect class="game-art-depth" x="68" y="28" width="91" height="127" rx="16"/>
        <rect x="65" y="22" width="91" height="127" rx="16" fill="#1d2540" stroke="currentColor" stroke-width="4"/>
        <path class="game-art-face" d="M112 42h22l-18 27h18l-37 42 8-30H87Z"/>
        <path d="m113 49-12 19" stroke="#faf9ff" stroke-width="3"/>
        <path d="M87 130h46" stroke="#88a9fa" stroke-width="5"/>
      </g>
      <circle cx="144" cy="133" r="23" fill="#ffe09e" stroke="#382441" stroke-width="4"/>
      <path d="m133 134 7 7 14-15" stroke="#59392b" stroke-width="6"/>`,
    addon: `
      <path d="M28 107 92 71l65 36v17l-65 37-64-37Z" fill="#413368" stroke="#9572e5" stroke-width="3"/>
      <path d="m28 105 64 36 65-36" stroke="#bb97ff" stroke-width="3"/>
      <path d="M28 81 92 45l65 36v17l-65 37-64-37Z" fill="#654ca5" stroke="#ab86f3" stroke-width="3"/>
      <path d="m28 81 64 36 65-36" stroke="#ecdfff" stroke-width="3"/>
      <path class="game-art-depth" d="M28 57 92 21l65 36v17l-65 37-64-37Z"/>
      <path class="game-art-face" d="M28 57 92 21l65 36-65 37Z"/>
      <path d="m70 45 44 25m-44 0 44-25" stroke="#35294d" stroke-width="9"/>`,
  };
  function art(id) {
    const gradient = 'game-enamel-' + id;
    return `<svg viewBox="0 0 184 184" fill="none" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
      <defs><linearGradient id="${gradient}" x1="0" x2=".85" y1="0" y2="1">
        <stop stop-color="#fff" offset="0"/><stop stop-color="currentColor" offset=".34"/>
        <stop stop-color="var(--game-deep)" offset="1"/>
      </linearGradient></defs>
      <g class="game-art-symbol" style="--game-enamel:url(#${gradient})">${artwork[id]}</g>
    </svg>`;
  }
  function smallIcon(type) {
    const icon = node('span','game-inline-icon');
    const paths = {
      flame:'<path d="M12 22a8 8 0 0 0 8-8c0-4-2-6-4-8 0 2-1 3-2 3 0-3-2-6-5-7 1 6-5 7-5 12a8 8 0 0 0 8 8Z"/><path d="M9 21c-2-3 0-5 2-7l1 2 2-4c4 5 2 8 1 9"/>',
      plays:'<path d="m8 5 11 7-11 7Z" fill="currentColor" stroke-width="2"/>',
      arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>'
    };
    icon.innerHTML = `<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">${paths[type]}</svg>`;
    return icon;
  }
  function moduleFor(id) { return window[descriptions.find(x=>x.id===id)?.module]; }
  function showLobby() {
    if(current)moduleFor(current)?.deactivate();
    current=null;ratingsApi?.setContext(null);lobby.hidden=false;arena.hidden=true;renderCards();
    mounted.forEach(el=>{el.hidden=true;});
    root.querySelector('.game-card-play')?.focus({preventScroll:true});
  }
  function openGame(id,teamRoster=null) {
    const info=descriptions.find(x=>x.id===id);if(!info||!active)return;
    if(current&&current!==id)moduleFor(current)?.deactivate();
    const gameModule=moduleFor(id);if(!gameModule?.mount)return;
    if(!mounted.has(id)) {const host=node('div','game-stage game-card--'+id);host.id='game-'+id;stage.append(host);mounted.set(id,host);}
    current=id;ratingsApi?.setContext(id);lobby.hidden=true;arena.hidden=false;title.textContent=info.name;updateGameStats();
    mounted.forEach((el,key)=>{el.hidden=key!==id;});
    if(teamRoster)gameModule.destroy();
    controllers.set(id,gameModule.mount(mounted.get(id),{...options,teamRoster}));
    handoff.hidden = id==='wheel';
    arena.querySelector('.games-back').focus({preventScroll:true});
    root.scrollIntoView({behavior:options.motionOff?.()?'instant':'smooth',block:'start'});
  }
  function changeGameWithTeams() {
    const roster=controllers.get(current)?.getState?.().teams?.map(({name,size})=>({name,size}));
    const panel=document.createElement('dialog');
    panel.className='coach-dialog';
    panel.setAttribute('aria-label','Same teams, different game');
    const head=node('header'), close=node('button','quiet','Close');
    close.onclick=()=>panel.close();head.append(node('h2','','Same teams, different game'),close);
    panel.append(head);
    if(!roster?.length)panel.append(node('p','','Start your first game to set the teams.'));
    else {
      panel.append(node('p','',roster.map(t=>t.name+' · '+t.size).join('   /   ')));
      const grid=node('div','coach-grid');
      descriptions.filter(g=>g.id!=='wheel'&&g.id!==current).forEach(game=>{
        const pick=node('button','quiet',game.name), state=controllers.get(game.id)?.getState?.();
        if(game.id==='draft'&&(roster.length>4||new Set(roster.map(t=>t.size)).size!==1)){
          pick.disabled=true;pick.textContent+=' · 2–4 equal teams';
        }else if(state && !['setup','finished'].includes(state.phase)){
          pick.disabled=true;pick.textContent+=' · game in progress';
        }
        pick.onclick=()=>{panel.close();openGame(game.id,roster);};
        grid.append(pick);
      });
      panel.append(grid);
    }
    document.body.append(panel);panel.addEventListener('close',()=>panel.remove(),{once:true});panel.showModal();
  }
  function average(id){const rating=ratingsSummary[id];return rating?.votes?rating.sum/rating.votes:-1;}
  function hottestId(){const rated=descriptions.filter(info=>ratingsSummary[info.id]?.votes);return rated.sort((a,b)=>average(b.id)-average(a.id)||(ratingsSummary[b.id].votes-ratingsSummary[a.id].votes))[0]?.id||null;}
  function rankedGames(){return descriptions.slice().sort((a,b)=>sortMode==='played'?(ratingsSummary[b.id]?.plays||0)-(ratingsSummary[a.id]?.plays||0)||average(b.id)-average(a.id):average(b.id)-average(a.id)||(ratingsSummary[b.id]?.votes||0)-(ratingsSummary[a.id]?.votes||0));}
  function ratingLabel(id){const rating=ratingsSummary[id];return !rating?'☆ Rate game':rating.votes?`★ ${(rating.sum/rating.votes).toFixed(1)} / 10`:'☆ Not rated yet';}
  function playLabel(id){const value=ratingsSummary[id]?.plays;return value===undefined?'Plays loading…':`${value} ${value===1?'play':'plays'}`;}
  function pauseForRating(){if(current){moduleFor(current)?.deactivate();moduleFor(current)?.mount(mounted.get(current),options);}}
  function rateGame(id){if(!active)return;pauseForRating();ratingsApi?.openForGame(id);}
  function updateGameStats(){if(!current||!liveRating)return;const info=descriptions.find(item=>item.id===current);liveRating.textContent=ratingLabel(current)+(ratingsSummary[current]?' · Rate':'');liveRating.setAttribute('aria-label','Rate '+info.name);livePlays.textContent=playLabel(current);livePlays.setAttribute('title','Completed or reviewed games');liveHot.hidden=hottestId()!==current;}
  function ratingButton(){const button=node('button','quiet games-pending-ratings','Finish ratings');button.type='button';button.hidden=!pendingCount;button.addEventListener('click',()=>{if(!active)return;pauseForRating();ratingsApi?.openPending();});ratingButtons.push(button);return button;}
  function renderCards(){if(!cards||ratingsApi?.getState().current)return;
    const signature=JSON.stringify([sortMode,descriptions.map(info=>{const rating=ratingsSummary[info.id];return rating?[rating.votes,rating.sum,rating.plays]:null;})]);
    // Keep the same card nodes, focus and running animations when a poll has no visual changes.
    if(signature===cardsSignature)return;cardsSignature=signature;
    const focused=document.activeElement?.closest?.('[data-game-id]')?.dataset.gameId,focusAction=document.activeElement?.dataset.gameAction;cards.replaceChildren();
    rankedGames().forEach(info=>{
      const hot=hottestId()===info.id,card=node('article','game-card game-card--'+info.id+(hot?' is-hottest':'')),top=node('div','game-card-top');
      top.append(node('span','game-card-tag',info.tag));
      if(hot) {
        const flame=node('span','game-hottest-badge');
        flame.append(smallIcon('flame'),node('span','','Hottest'));
        flame.title='Highest average squad rating';
        top.append(flame);
      }
      const visual=node('div','game-card-art');visual.innerHTML=art(info.id);
      const play=node('button','game-card-play');play.type='button';play.setAttribute('aria-label','Play '+info.name);
      play.dataset.gameAction='play';play.append(node('span','','Play'),smallIcon('arrow'));play.addEventListener('click',()=>openGame(info.id));
      const rating=ratingsSummary[info.id],stats=node('div','game-card-stats'),ratingGroup=node('div','game-card-rating-group');
      const rate=node('button','game-card-rate',ratingLabel(info.id));rate.type='button';rate.dataset.gameAction='rate';rate.setAttribute('aria-label','Rate '+info.name);rate.addEventListener('click',()=>rateGame(info.id));
      ratingGroup.append(rate);
      if(rating)ratingGroup.append(node('span','game-card-votes',`${rating.votes} ${rating.votes===1?'vote':'votes'}`));
      const plays=node('span','game-card-plays',playLabel(info.id));plays.setAttribute('title','Completed or reviewed games');stats.append(ratingGroup);if(rating)stats.append(plays);
      const footer=node('div','game-card-footer');
      footer.append(stats,play);
      card.dataset.gameId=info.id;
      card.append(top,visual,node('h2','',info.name),node('p','game-card-desc',info.description),footer);
      cards.append(card);
    });
    if(focused)cards.querySelector(`[data-game-id="${focused}"] [data-game-action="${focusAction||'play'}"]`)?.focus({preventScroll:true});
  }
  function mount(container, config={}) {
    if(root===container)return;root=container;cardsSignature='';options={...config,onComplete:details=>ratingsApi?.complete(details)};root.classList.add('games-shell');root.addEventListener('click',()=>ratingsApi?.cancelPrompt(),true);
    lobby=node('div','games-lobby');const head=node('div','games-heading'),heading=node('div');
    heading.append(node('h1','','Squad games'));
    head.append(heading);
    cards=node('div','games-grid');renderCards();
    const note=node('p','games-note','Game scores count for this session only. League points stay the same.');
    const ratingBar=node('div','games-rating-bar'),sorts=node('div','games-sort');sorts.setAttribute('role','group');sorts.setAttribute('aria-label','Sort games');
    [['hottest','Hottest'],['played','Most played']].forEach(([value,label])=>{const button=node('button','games-sort-button');button.append(smallIcon(value==='hottest'?'flame':'plays'),node('span','',label));button.type='button';button.dataset.gameSort=value;button.setAttribute('aria-pressed',String(sortMode===value));button.addEventListener('click',()=>{if(!active)return;sortMode=value;sortButtons.forEach(item=>item.setAttribute('aria-pressed',String(item.dataset.gameSort===sortMode)));renderCards();});sortButtons.push(button);sorts.append(button);});
    ratingBar.append(sorts,ratingButton());
    head.append(ratingBar);lobby.append(head,cards,note);
    arena=node('div','games-arena');arena.hidden=true;const bar=node('div','games-toolbar'),back=node('button','quiet games-back','← All games');back.type='button';back.addEventListener('click',showLobby);title=node('span','games-session-label');liveRating=node('button','quiet games-live-rating','☆ Rate this game');liveRating.type='button';liveRating.addEventListener('click',()=>rateGame(current));livePlays=node('span','games-live-plays');liveHot=node('span','games-live-hot');liveHot.append(smallIcon('flame'),node('span','','Hottest'));liveHot.hidden=true;
    handoff=node('button','quiet coach-handoff','Same teams, different game');handoff.type='button';handoff.setAttribute('aria-label','Same teams, different game');handoff.title='Same teams, different game';handoff.append(node('span','coach-handoff-short','Same teams ↗'));handoff.onclick=changeGameWithTeams;
    bar.append(back,handoff,title,liveHot,livePlays,liveRating,ratingButton());stage=node('div','games-stage');arena.append(bar,stage);root.append(lobby,arena);
    if(window.SWLGameRatings&&typeof config.requestRatings==='function')ratingsApi=window.SWLGameRatings.create({games:descriptions,request:config.requestRatings,onChange:(summary,pending)=>{ratingsSummary=summary;pendingCount=pending;ratingButtons.forEach(button=>{button.hidden=!pending;button.textContent=`Finish ratings${pending>1?' ('+pending+')':''}`;});if(!current)renderCards();else updateGameStats();config.onSaveChange?.();}});
  }
  function setActive(value) {
    active=Boolean(value);ratingsApi?.setActive(active);if(active)ratingsApi?.refresh();
    if(current) {
      if(active)moduleFor(current)?.mount(mounted.get(current),options);
      else moduleFor(current)?.deactivate();
    }
  }
  window.SWLGames=Object.freeze({mount,setActive,retrySaves:()=>ratingsApi?.flush(),getSavingState:()=>ratingsApi?.getState()||{},get current(){return current;}});
})();
