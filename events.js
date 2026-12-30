(() => {
'use strict';
const $=id=>document.getElementById(id);
const stops=window.PYLON_STOPS, states=window.PYLON_STATES;
const contact='hello@subjectmedias.com';
if(!stops?.length){ $('intro').innerHTML='<h1>Events</h1><p>Schedule unavailable. <a href="mailto:hello@subjectmedias.com">Ask about coverage</a></p>';return; }
const areas=['Midwest','Mid-South','Northeast','Southeast','West','Canada','Mexico','Japan'];
const monthName=['','January','February','March','April','May','June','July','August','September','October','November','December'];
const arrow='<span class="arrow" aria-hidden="true">→</span>';
const chicago=e=>e.id==='chicago-0102';
const dest=e=>chicago(e)?'/chicago':'#stop/'+e.id;
const iso=t=>new Date(t).toISOString().slice(0,10);
const days=e=>Array.from({length:1+(Date.parse(e.end)-Date.parse(e.start))/86400000},(_,k)=>iso(Date.parse(e.start)+86400000*k));
const overnight=(a,b)=>a && b && Date.parse(b.start)-Date.parse(a.end)===86400000 && a.city!==b.city;
const fmt=(d,opts)=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',...opts});
const short=d=>fmt(d,{month:'short',day:'numeric'});
const day=d=>fmt(d,{weekday:'long',month:'short',day:'numeric'});
const range=e=>short(e.start)+(e.end===e.start?'':'–'+Number(e.end.slice(-2)));
const place=e=>e.city+(e.state==='DC'?', D.C.':', '+e.state);
const timezoneCache=new Map();
function today(e){
  if(!timezoneCache.has(e.tz))timezoneCache.set(e.tz,new Intl.DateTimeFormat('sv-SE',{timeZone:e.tz,year:'numeric',month:'2-digit',day:'2-digit'}));
  return timezoneCache.get(e.tz).format(new Date());
}
const active=e=>today(e)<=e.end;
const mail=(subject,body)=>'mailto:'+contact+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body.replace(/\n/g,'\r\n'));
const regionURL=r=>'#film/'+r;
const back='<a class="back" href="#events">← All events</a>';
const title=t=>document.title=t+' | Subject Media';
const setOptions=(el,items)=>items.forEach(([v,label])=>el.add(new Option(label,v)));
function venueInfo(e){
  if(!e.venue)return 'Check with Pylon for the venue.';
  if(!e.address)return e.venue;
  const query=encodeURIComponent(e.venue+', '+e.address);
  return `${e.venue}<br><a class="map" href="https://www.google.com/maps/search/?api=1&amp;query=${query}" target="_blank" rel="noopener noreferrer">${e.address} ↗</a>`;
}
function matchesSearch(e,query){
  if(!query)return true;
  const code=query.toUpperCase();
  if(Object.hasOwn(states,code))return code===e.state;
  return [e.name,e.city,e.state,states[e.state],e.region,e.venue,e.label,place(e),e.address]
    .join(' ').toLowerCase().includes(query);
}
setOptions($('area'),areas.map(r=>[r,r]));
setOptions($('month'),[1,2,3,4,5].map(m=>[String(m),monthName[m]]));
let currentTour='',lastAnchor=null;
function filter(){
  const query=$('search').value.toLowerCase().trim(), area=$('area').value, m=$('month').value;
  $('recruit').href=area?regionURL(area):'#film';
  const found=stops.filter(e=>(!currentTour||e.tour===currentTour)&&(!area||area===e.region)&&(!m||Number(m)===Number(e.start.slice(5,7)))&&matchesSearch(e,query));
  for(const tab of document.querySelectorAll('[data-tour]'))tab.setAttribute('aria-pressed',String(tab.dataset.tour===currentTour));
  $('count').textContent=found.length+' of '+stops.length+' stops';
  $('reset').hidden=!(currentTour||area||m||query);
  const next=found.find(active);
  $('next').hidden=!next;
  if(next){
    $('next').href=dest(next);
    $('next').textContent=next.name+' · '+range(next)+' →';
  }
  let markup='',prev='';
  for(const e of [...found.filter(active),...found.filter(s=>!active(s))]){
    const open=active(e), month=(open?'':'Past · ')+monthName[Number(e.start.slice(5,7))]+' 2027';
    if(month!==prev){markup+=`<h2 class="sectionTitle">${month}</h2>`;prev=month;}
    markup+=`<a class="row" href="${dest(e)}" data-stop="${e.id}"><span class="date">${range(e)}</span><span class="cell"><strong>${e.name}</strong><small>${e.label&&e.label.length<25?e.label+' · ':''}${place(e)}</small></span><span class="tag ${e.tour==='Speed Strike'?'speed':''}">${e.tour}</span><span class="area">${e.region}</span><span class="status ${chicago(e)?'chi':''}">${!open?'Closed':chicago(e)?'Check availability':'Seeking filmers'}</span>${arrow}</a>`;
  }
  $('list').innerHTML=markup||'<div class="empty"><h2>No matching stops</h2><p>Try another city or clear the filters.</p><button class="link" id="clearEmpty">Show all events</button></div>';
  if($('clearEmpty'))$('clearEmpty').onclick=reset;
}
function reset(){
  for(const id of ['search','area','month'])$(id).value='';
  currentTour='';filter();$('search').focus();
}
$('reset').onclick=reset;
$('search').oninput=filter;
$('area').onchange=$('month').onchange=filter;
document.querySelectorAll('[data-tour]').forEach(btn=>btn.onclick=()=>{currentTour=btn.dataset.tour;filter()});
$('list').addEventListener('click',e=>{const a=e.target.closest('a[data-stop]');lastAnchor=a?.dataset.stop;});
function eventPage(e){
  title(e.name+' • '+range(e)+', 2027');
  const open=active(e);
  const note=e.label?'<p>'+e.label+'</p>':'';
  const requests=days(e).filter(d=>d>=today(e)).map(d=>{
    const subject=`${e.tour} | ${e.name} | ${short(d)}, 2027`;
    const body=`Hello Subject Media,\nCould you check photo or video availability for ${place(e)} on ${day(d)}, 2027?\nTeam:\nKickoff (local time):\nField:\nTeam or individual coverage:\nPhoto, video or both:\nPlease omit player names and documents.`;
    return `<a class="daylink" href="${mail(subject,body)}">${day(d)} <span>Ask by email →</span></a>`;
  }).join('');
  $('location').innerHTML=`<a class="go-back" href="#events">← All events</a><p class="hero-kicker">Pylon ${e.tour} · ${range(e)}, 2027</p><h1 class="hero-title ${e.name.length>10?"compact":""}">${e.name}</h1><p class="hero-offer">${e.venue?venueInfo(e):place(e)+'<br>Check with Pylon for the venue.'}</p>`;
  $('stop').innerHTML=`<div class="two"><div class="panel"><p class="kicker">${open?'Free inquiry · Adults only':'Event ended'}</p><h2>${open?'Check availability':'Requests closed'}</h2>${note}
  ${open?'<p>Choose a game day to draft an email. Include your team, kickoff time and field. We’ll confirm availability and pricing.</p>'+requests+'<p class="tiny">A parent or guardian must request individual coverage for a minor. Leave out player names, footage and documents. An inquiry doesn’t reserve a crew or authorize filming.</p>':'<p>For help with existing coverage, include the game date in your email.</p>'}
  <a href="mailto:${contact}">${contact}</a></div>
  <div class="panel"><p class="kicker">For filmers &nbsp; / &nbsp; ${e.region}</p><h2>Film in ${['Canada','Mexico','Japan'].includes(e.region)?'':'the '}${e.region}</h2><p>Review the regional schedule, flag travel conflicts and tell us which dates you can cover.</p>
  <a class="pill" href="${regionURL(e.region)}${open?'/'+e.id:''}">${open?'Start with this event':'View regional dates'} →</a>
  <p class="tiny">Interested in the full region? Choose every available stop on the next screen.</p><a href="mailto:Kyron@pylonfootball.com">Pylon event questions</a></div></div>`;
}
function film(region,focus){
  const r=areas.includes(region)?region:'';
  const roster=stops.filter(e=>e.region===r&&active(e));
  const territory=r||'a region';
  title('Film '+territory+' • 2027');
  const changes=roster.filter((e,i)=>overnight(roster[i-1],e));
  const slices=roster.map((e,i)=>{
    const prev=roster[i-1];
    const travel=overnight(prev,e)?`<span class="minor">From ${prev.city} overnight</span>`:'';
    return `<label class="pick"><input type="checkbox" name="event" value="${e.id}" ${focus===e.id?'checked':''}><span><b>${e.name}</b><small>${e.tour} · ${e.state}${e.label?' · '+e.label:''}</small>${travel}</span><span class="date">${range(e)}</span></label>`;
  }).join('');
  const regionLinks=areas.map(a=>`<a href="${regionURL(a)}" aria-current="${a===r}">${a} · ${stops.filter(e=>e.region===a&&active(e)).length}</a>`).join('');
  $('film').innerHTML=back+`<div class="recruitHero"><p class="kicker">Subject Media &nbsp; / &nbsp; Filmer applications</p><h1>Film <em>${r&&r!=='Japan'&&r!=='Mexico'&&r!=='Canada'?'the ':''}${territory}.</em></h1><p>Pick a region to see the dates. Apply for the full schedule or offer local backup.</p></div>
  <nav class="regionPicker" aria-label="Choose a region">${regionLinks}</nav>`;
  if(!r){$('film').insertAdjacentHTML('beforeend','<div class="panel"><h2>How it works</h2><p>Review each stop and any overnight travel. Choose your role and dates, then send one email with your portfolio. We’ll review your experience and discuss pay, travel, permissions and delivery before confirming assignments in writing.</p><a class="green" href="/fellowship">Learn about the creator fellowship →</a></div>');return;}
  if(!roster.length){$('film').insertAdjacentHTML('beforeend','<p>No remaining dates for this region. <a href="mailto:'+contact+'">Ask about future opportunities</a></p>');return;}
  const remaining=roster.reduce((n,e)=>n+days(e).filter(d=>d>=today(e)).length,0);
  $('film').insertAdjacentHTML('beforeend',`<form id="interest" class="two">
  <div class="panel"><h2>${r} schedule</h2><div class="statrow"><span><b>${roster.length}</b>Stops</span><span><b>${remaining}</b>Event days</span><span><b>${changes.length}</b>Overnight moves</span></div>
  <p class="tiny">Select the stops you can cover for all remaining game days. Check travel between cities before choosing the full region. Note any restrictions below.</p>
  <div class="headings"><button class="link" type="button" id="all">Select full region</button><button id="none" type="button" class="link">Clear dates</button></div>
  ${slices}</div>
  <div class="panel apply">
  <p class="kicker" role="status" id="picked"></p><h2>Your availability</h2>
  <label>Role<select id="role"><option>Regional lead</option><option>Local filmer</option><option>Backup filmer</option></select></label>
  <label>Name or crew name<input required id="applicant" autocomplete="name" maxlength="75" pattern=".*\\S.*"></label>
  <label>Home city and state or country<input required id="base" maxlength="80" autocomplete="address-level2" pattern=".*\\S.*"></label>
  <label>Portfolio link <small>Optional. Share work you have permission to show.</small><input type="url" id="portfolio" placeholder="https://" maxlength="200" pattern="https?://.+"></label>
  <label>Travel, gear and availability notes<textarea maxlength="240" id="availability" placeholder="Travel limits, dates needing backup or your usual camera setup"></textarea></label>
  <label class="confirm"><input type="checkbox" required id="reviewed"><span>I reviewed the selected dates and travel. I’m available for these stops, subject to the details in my notes and a written agreement.</span></label>
  <button type="submit" class="pill" id="prepare">Review email →</button>
  <p class="tiny">This is an expression of interest. Assignments, rates, travel costs, access and delivery terms need separate written confirmation. If you’re under 18, have a parent or guardian contact us with you.</p>
  <div class="draft" id="draft" tabindex="-1" hidden><h3>Review your email</h3><p>Nothing has been sent. Open your email app and send, or copy this text to <a href="mailto:${contact}">${contact}</a>.</p><textarea id="draftText" class="copy" aria-label="Email draft" readonly></textarea><div class="actionline"><a id="send" class="pill">Open email →</a><button type="button" class="link" id="copy">Copy text</button></div><p id="copied" role="status"></p></div>
  </div></form>`);
  const boxes=Array.from($('interest').querySelectorAll('input[name="event"]'));
  const selected=()=>roster.filter((e,i)=>boxes[i].checked);
  function update(){
    const n=selected().length;
    $('picked').textContent=n===roster.length?'Full region · '+n+' stops selected':n+' of '+roster.length+' stops selected';
    $('prepare').disabled=!n;$('draft').hidden=true;$('send').removeAttribute('href');$('copied').textContent='';
  }
  function setAll(v){boxes.forEach(b=>b.checked=v);$('reviewed').checked=false;update();}
  $('all').onclick=()=>setAll(true);$('none').onclick=()=>setAll(false);
  $('interest').oninput=ev=>{if(ev.target.id!=='reviewed')$('reviewed').checked=false;update();};
  $('interest').onsubmit=ev=>{
    ev.preventDefault();
    const chosen=selected();
    if(!chosen.length||!$('reviewed').checked)return;
    if(chosen.some(e=>!active(e))){$('picked').textContent='A date closed. Refresh to review availability.';return;}
    const full=chosen.length===roster.length;
    const subject=`Pylon 2027 | ${r} | ${$('role').value} | ${full?'Full region':chosen.length+' stops'}`;
    const schedule=chosen.map(e=>range(e)+' '+e.name+' ('+(e.tour==='Legacy Tour'?'LT':'SS')+')').join('\n');
    const body=`Subject Media filmer interest • 2027\n${$('applicant').value.trim()} | ${$('base').value.trim()}\nRole: ${$('role').value} / ${r}\nPortfolio: ${$('portfolio').value.trim()||'Not provided'}\n\n${full?'All remaining regional stops':'Selected dates'} (${chosen.length})\nLT = Legacy Tour. SS = Speed Strike.\n${schedule}\n\nNotes: ${$('availability').value.trim()||'None'}\nI reviewed these dates and travel. I am available subject to the notes above and a written agreement. Please contact me to discuss rates, expenses, access and delivery before confirming.\nSchedule reviewed ${new Date().toISOString().slice(0,10)} UTC.`;
    $('draftText').value='Subject: '+subject+'\n\n'+body;
    $('send').href=mail(subject,body);$('draft').hidden=false;
    $('draft').focus({preventScroll:true});$('draft').scrollIntoView({block:'nearest'});
  };
  $('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('draftText').value);$('copied').textContent='Copied.';}catch{$('draftText').focus();$('draftText').select();$('copied').textContent='Text selected. Choose Copy on your device.';}};
  update();
}
function render(){
  const [mode,key,focus]=location.hash.slice(1).split('/');
  if(mode==='content'&&$('intro').hidden)return;
  const e=mode==='stop'&&stops.find(s=>s.id===key);
  if(e && chicago(e)){location.replace('/chicago');return;}
  const section=mode==='film'?'film':e?'stop':'schedule';
  ['intro','stop','schedule','film'].forEach(id=>$(id).hidden=id!==section);
  $('tourNav').setAttribute('aria-current',section==='film'?'false':'page');
  $('filmNav').setAttribute('aria-current',section==='film'?'page':'false');
  document.body.dataset.view=section;
  $('banner').hidden=section==='film';
  $('opening').hidden=section!=='schedule';
  $('location').hidden=section!=='stop';
  $('coverage').href=section==='stop'?'#stop':'#schedule';
  document.querySelector('.skip').href=section==='schedule'?'#schedule':'#content';
  $('coverage').textContent=section==='stop'?'Ask about coverage':'Book coverage';
  $('coverage').onclick=ev=>{
    ev.preventDefault();
    if(section==='film'){location.hash='schedule';return;}
    $(section).scrollIntoView({block:'start'});
    if(section==='schedule')$('search').focus({preventScroll:true});
  };
  if(section==='film')film(key,focus);
  else if(e)eventPage(e);
  else {title('Pylon 2027 events');filter();}
  if(mode==='schedule'){
    $('schedule').scrollIntoView();
    $('search').focus({preventScroll:true});
    return;
  }
  window.scrollTo(0,0);
  if(section==='schedule'&&lastAnchor){
    const link=document.querySelector('[data-stop="'+lastAnchor+'"]');
    if(link){link.focus({preventScroll:true});link.scrollIntoView({block:'center'});}
    lastAnchor=null;
  }else if(location.hash)$('content').focus({preventScroll:true});
}
window.addEventListener('hashchange',render);
// Keep a tab left open overnight current without discarding a filmer's draft.
const currentDates=()=>new Map(stops.map(e=>[e.tz,today(e)]));
let dateKey=currentDates();
function refreshDates(){
  const key=currentDates();
  const changed=e=>key.get(e.tz)!==dateKey.get(e.tz);
  if(stops.some(changed)){
    const affected=stops.filter(e=>changed(e)&&dateKey.get(e.tz)>=e.start&&dateKey.get(e.tz)<=e.end);
    dateKey=key;
    if(!$('schedule').hidden)filter();
    else if(!$('stop').hidden){
      const stop=stops.find(s=>s.id===location.hash.split('/')[1]);
      if(stop)eventPage(stop);
    }else if($('interest')){
      const region=location.hash.split('/')[1];
      if(!affected.some(e=>e.region===region))return;
      const selected=new Set([...document.querySelectorAll('#interest input[name="event"]:checked')].map(b=>b.value));
      const values=['applicant','base','role','portfolio','availability'].map(id=>[id,$(id).value]);
      film(region);
      if(!$('interest'))return;
      for(const [id,value] of values)$(id).value=value;
      for(const box of document.querySelectorAll('#interest input[name="event"]'))box.checked=selected.has(box.value);
      $('interest').dispatchEvent(new Event('input'));
      $('picked').textContent+=' · Check dates again before sending.';
    }
  }
}
render();
refreshDates();
window.addEventListener('pageshow',refreshDates);
window.addEventListener('focus',refreshDates);
setInterval(refreshDates,30000);
})();
