(() => {
  'use strict';
  // IGA tags are populated only for individually verified entries in the official code.
  // IDs follow skills, not screen positions: the two upgraded leaps retain their tags.
  // Replaced spins/jumps and new skills have no tag until their exact entry is verified.
  const IGA = window.SWLTrainingFocus.iga;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function mount(root, {categories,skills}) {
    if (!root || root.dataset.mounted) return;
    root.dataset.mounted = 'true';
    const tierOrder={base:0,upgrade:1,pro:2};
    const order=complex=>complex.c.id==='handstands'?3:complex.c.id==='vault'?(complex.tier==='run'?4:5):(tierOrder[complex.tier]??6);
    const complexes=categories.flatMap(c=>c.tiers.map(([tier,label])=>({c,tier,label}))).sort((a,b)=>order(a)-order(b));
    root.innerHTML = `<div class="catalogue-back"><button class="quiet" type="button" data-close-skills>← Back</button></div><div class="catalogue-head"><h1 id="allSkillsTitle" tabindex="-1">All skills</h1><p>★ Earn a starred bonus once at Achieved. Keep it at Perfect.</p></div><div id="catalogueStep" class="junior-step" hidden></div><div class="catalogue-filters" role="group" aria-label="Filter skill catalogue"><button type="button" data-catalogue-category="all" aria-pressed="true">All complexes</button>${categories.map(c=>`<button type="button" data-catalogue-category="${esc(c.id)}" aria-pressed="false">${esc(c.name)}</button>`).join('')}</div><div class="catalogue-grid">${complexes.map(({c,tier,label},i)=>{
      const group=skills.filter(k=>k.category===c.id&&k.tier===tier);
      return `<article class="catalogue-complex" data-catalogue-group="${esc(c.id)}" data-catalogue-tier="${esc(tier)}"><div class="catalogue-complex-head"><div><p><span class="complex-index">${i+1}</span> ${esc(c.name)}</p><h2>${esc(label)}</h2></div><span class="catalogue-points">${group[0]?.points||0}<small>base pts</small></span></div><ol>${group.map(k=>`<li><span>${esc(k.name)}${k.achievementBonus?` <small class="studio-bonus" aria-label="Achievement bonus ${k.achievementBonus} points">★ +${k.achievementBonus}</small>`:''}${IGA[k.id]?.note?`<small class="catalogue-skill-note">${esc(IGA[k.id].note)}</small>`:''}</span>${IGA[k.id]?`<small class="iga-grade">IGA-${esc(IGA[k.id].grade)}</small>`:''}</li>`).join('')}</ol><p class="catalogue-bonus">All three Perfect <b>+1 point</b></p></article>`;
    }).join('')}</div><p class="catalogue-note">Perfect doubles the base points. All three Perfect earn one more point for the complex.</p><p id="igaSourceNote">IGA tags show <strong>floor difficulty letters and vault values</strong>, separate from competition grades. Regional-only entries and coach-supplied vault values are labelled. <a href="https://www.independentgymnastics.com/wp-content/uploads/2022/10/UPDATED-WAG-CODE-OF-POINTS-2026.pdf#page=9" target="_blank" rel="noopener noreferrer">IGA Women’s Artistic Code of Points 2026 · floor table ↗</a></p>`;
    root.addEventListener('click', event => {
      const button = event.target.closest('[data-catalogue-category]');
      if (!button || !root.contains(button)) return;
      const category = button.dataset.catalogueCategory;
      root.querySelectorAll('[data-catalogue-category]').forEach(item => item.setAttribute('aria-pressed',String(item===button)));
      root.querySelectorAll('[data-catalogue-group]').forEach(item => { item.hidden = item.dataset.locked==='true'||(category !== 'all' && item.dataset.catalogueGroup !== category); });
    });
  }
  function update(root,gate,refresh){
    if(!root?.dataset.mounted)return;
    const tools=window.SWLSquadTools;
    tools.mountProgress(root.querySelector('#catalogueStep'),gate,refresh);
    const holds=root.querySelector('[data-catalogue-category="handstands"]');
    if(holds)holds.hidden=Boolean(gate);
    if(gate&&holds?.getAttribute('aria-pressed')==='true'){
      holds.setAttribute('aria-pressed','false');
      root.querySelector('[data-catalogue-category="all"]').setAttribute('aria-pressed','true');
    }
    const category=root.querySelector('[data-catalogue-category][aria-pressed="true"]')?.dataset.catalogueCategory||'all';
    for(const item of root.querySelectorAll('[data-catalogue-group]')){
      const {catalogueGroup:id,catalogueTier:tier}=item.dataset;
      const locked=!tools.allowed(gate,id,tier);
      item.dataset.locked=String(locked);
      item.hidden=locked||(category!=='all'&&id!==category);
    }
  }
  window.SWLSkillsCatalogue = Object.freeze({mount,update});
})();
