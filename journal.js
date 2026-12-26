// Calendar days are local, including around midnight and daylight saving transitions.
function localDay(d) {
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
function offsetDay(n, date=todayStr()) {
  const d=new Date(date+'T12:00:00');
  d.setDate(d.getDate()+n);
  return localDay(d);
}
const byId=id=>document.getElementById(id);
let calendarOpen=false;
let month=todayStr().slice(0,7), selectedDay=todayStr();
function moveMonth(delta) {
  const d=new Date(month+'-01T12:00:00');
  d.setMonth(d.getMonth()+delta);
  month=localDay(d).slice(0,7);
  refreshCalendar();
}
function refreshCalendar(){
  if(byId('calendar')){
    byId('calendar').innerHTML=calendarHTML();
    byId('calendar-label').textContent='Workout calendar · '+fmtDate(selectedDay);
  }
}
function calendarHTML(){
  const start=new Date(month+'-01T12:00:00');
  const dates=DB.workouts.filter(w=>w.date.startsWith(month));
  const days=new Date(start.getFullYear(),start.getMonth()+1,0).getDate();
  const sessions=DB.workouts.filter(w=>w.date===selectedDay);
  const rest=DB.restDays.some(r=>r.date===selectedDay);
  return `<div class="card-title-row">
    <button class="chip" aria-label="Previous month" onclick="moveMonth(-1)">‹</button>
    <strong>${start.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</strong>
    <button class="chip" aria-label="Next month" ${month>=todayStr().slice(0,7)?'disabled':''} onclick="moveMonth(1)">›</button></div>
    <div class="stat-sub">${dates.length} workout${dates.length===1?'':'s'} this month</div>
    <div class="calendar-grid">
    ${[...'MTWTFSS'].map(s=>`<span>${s}</span>`).join('')}
    ${'<span></span>'.repeat((start.getDay()+6)%7)}
    ${Array.from({length:days},(_,i)=>{
      const date=month+'-'+String(i+1).padStart(2,'0');
      const names=dates.filter(w=>w.date===date).map(w=>rotation[w.type].label);
      const label=names.length?names[0]+(names.length>1?' +':''):DB.restDays.some(r=>r.date===date)?'Rest':'';
      return `<button class="${names.length?'trained':''}" aria-pressed="${date===selectedDay}" ${date>todayStr()?'disabled':''} onclick="chooseDay('${date}')">${i+1}<small>${label}</small></button>`;
    }).join('')}</div>
    <div class="card-title-row"><strong>${fmtDate(selectedDay)}</strong>
    <button class="link-btn" onclick="chooseDay(todayStr())">Today</button></div>
    ${sessions.map(w=>`<div class="list-row"><button class="link-btn" onclick="chooseDay('${w.date}','${w.type}')">${rotation[w.type].label} · ${w.exercises.length} exercises · Edit</button><button class="lr-icon-btn" onclick="deleteWorkout('${w.id}')">${ICONS.trash}</button></div>`).join('')}
    ${DB.drafts.filter(d=>d.date===selectedDay).map(d=>`<button class="link-btn" onclick="chooseDay('${d.date}','${d.type}')">Resume ${rotation[d.type].label}</button>`).join('')}
    ${rest ? 'Rest day' : ''}
    ${!sessions.length && !DB.drafts.some(d=>d.date===selectedDay) ? restButton(selectedDay) : ''}`;
}
function chooseDay(date, type){
  calendarOpen=false;
  selectedDay=date;
  month=date.slice(0,7);
  go('workout',null,{type:type || sessionForDay(date)});
}
function finishDraft(ti){
  const type=wtType(ti), date=workoutState.dates[type];
  const matches = w=>w.type===type && w.date===date;
  const draft=DB.drafts.find(matches);
  const workout=DB.workouts.find(matches);
  if(!draft) return;
  const exercises=loggedWorkoutExercises(draft.exercises);
  if(!exercises.length || draft.exercises.some(e=>e.sets.some(s=>
    (s.weight!=='' || s.reps!=='') && !completeSet(s)) || (e.notes && !e.sets.some(completeSet))))
    return alert('Complete each started set with kg and reps. Use 0 kg for body weight, or clear the row.');
  DB.drafts=DB.drafts.filter(d=>d!==draft);
  if(workout) Object.assign(workout,{exercises,finished:true});
  else DB.workouts.push({id:uid(),date,type,legacy:!!draft.legacy,exercises,finished:true});
  workoutState.loaded[type]=null;
  saveDB();
  go('today');
}
function timerHTML(){
  return `<div class="chip-row" style="align-items:center"><span class="stat-sub">Rest</span>
    ${[60,90,120,180].map(n=>`<button class="chip" onclick="startRest(${n})">${n}s</button>`).join('')}</div>
    <div id="timer" style="position:fixed;top:10px;right:70px;z-index:100"></div>`;
}
function startRest(n){
  DB.restUntil=n?Date.now()+n*1000:0;
  saveDB(); tick();
}
function tick(){
  const el=byId('timer');
  if(!el||(!DB.restUntil&&!el.childNodes.length))return;
  const left=Math.ceil((DB.restUntil-Date.now())/1000);
  el.innerHTML=DB.restUntil?`<button class="chip active" onclick="startRest(0)">${left>0?'Rest '+left+'s':'Rest complete'} ×</button>`:'';
}
setInterval(tick,1000);
function exerciseDetails(ti,ri){
  const type=wtType(ti);
  const name=workoutState.exercises[type][ri].name;
  const range=repRange(name);
  openSheet(`<div class="sheet-header"><h2>${wtEsc(name)}</h2><button class="sheet-close" aria-label="Close" onclick="closeSheet()">×</button></div>
    <form class="nutrition-editor" novalidate onsubmit="event.preventDefault();saveRange(${ti},${ri})">
      <div class="field"><label for="lift-planned-sets">Planned sets · ${rotation[type].label}</label>
        <input id="lift-planned-sets" type="number" inputmode="numeric" min="1" max="${WT_MAX_COLS}" value="${plannedSets(type,name)}">
      </div>
      <div class="nutrition-fields workout-plan-fields">
        <div class="field"><label for="low">Min reps</label><input id="low" type="number" inputmode="numeric" min="1" value="${range.low}"></div>
        <div class="field"><label for="high">Max reps</label><input id="high" type="number" inputmode="numeric" min="1" value="${range.high}"></div>
      </div>
      <button class="btn btn-primary" type="submit">Save sets & range</button>
    </form>
    <p class="section-label">History · kg × reps</p>
    ${getRecentWorkouts(DB.workouts.length).map(w=>{
      const e=w.exercises.find(ex=>ex.name===name);
      return e?`<div class="list-row"><div>${w.date} · ${rotation[w.type].label}<div class="stat-sub">${wtEsc(e.notes)}</div></div>${e.sets.map(s=>s.weight+'×'+s.reps).join(' · ')}</div>`:'';
    }).join('')||'No sets yet'}`);
}
function repRange(name){return DB.ranges.find(r=>r.name===name)||liftRanges.get(name)||{low:6,high:8}}
function saveRange(ti,ri){
  const type=wtType(ti);
  const name=workoutState.exercises[type][ri].name;
  const sets=+byId('lift-planned-sets').value;
  const low=+byId('low').value,high=+byId('high').value;
  if(!Number.isInteger(sets)||sets<1||sets>WT_MAX_COLS) return alert(`Enter 1 to ${WT_MAX_COLS} planned sets.`);
  if(!Number.isInteger(low)||!Number.isInteger(high)||low<1||high<low) return alert('Enter a valid minimum and maximum.');
  if(sets!==plannedSets(type,name)){
    const targets=DB.settings.workoutSetTargets;
    DB.settings.workoutSetTargets={...targets,[type]:{...targets?.[type],[name]:sets}};
    workoutState.cols[type]=Math.max(workoutState.cols[type],sets);
  }
  DB.ranges=DB.ranges.filter(r=>r.name!==name).concat({name,low,high});
  saveDB(); closeSheet(); wtRerender(ti);
}

const metrics={calories:'kcal',protein:'g',water:'ml',fiber:'g',sleep:'h',steps:'steps'};
let metric='calories',period=7;
function historyHTML(){
  const target=DB.settings[(metric==='calories'?'calorie':metric)+'Target'];
  const dates=Array.from({length:period},(_,i)=>offsetDay(i-period+1));
  const values=dates.map(date=>DB.nutrition.find(n=>n.date===date)?.[metric]);
  const logged=values.filter(Number.isFinite);
  const max=Math.max(1,target||0,...logged);
  const avg=logged.reduce((a,b)=>a+b,0)/logged.length;
  return `<div class="card nutrition-history"><div class="card-title-row"><h2>Nutrition trends</h2>
    <div class="chip-row" role="group" aria-label="History period">${[7,30].map(n=>`<button id="nutrition-period-${n}" class="chip ${period===n?'active':''}" aria-pressed="${period===n}" onclick="period=${n};updateNutritionHistory(this.id)">${n} days</button>`).join('')}</div></div>
    <div class="field">
      <label for="nutrition-metric">Metric</label>
      <select id="nutrition-metric" onchange="metric=this.value;updateNutritionHistory(this.id)">${Object.keys(metrics).map(k=>`<option value="${k}" ${metric===k?'selected':''}>${capitalize(k)}</option>`).join('')}</select>
    </div>
    <div class="stat-sub">${logged.length?`Average ${round1(avg)} ${metrics[metric]} · ${logged.length} logged day${logged.length===1?'':'s'}`:'No entries for this period'}</div>
    <div class="bars">${values.map((v,i)=>`<button ${v==null?'disabled':''} title="${dates[i]} · ${v??'—'}" onclick="openQuickNutrition(DB.nutrition.find(n=>n.date==='${dates[i]}'))" style="height:${v==null?0:Math.max(2,100*v/max)}%"></button>`).join('')}
    ${target?`<i style="bottom:${100*target/max}%"></i>`:''}</div>
    <div class="card-title-row stat-sub"><span>${fmtDate(dates[0])}</span><span>Today</span></div>
    <div class="stat-sub">${target?`Target ${target} ${metrics[metric]} · Met on ${logged.filter(v=>v>=target).length}/${logged.length} logged day${logged.length===1?'':'s'}`:'Set a target in Settings'}</div></div>`;
}
function mealsHTML(){
  return `<div class="card saved-meals"><div class="card-title-row"><strong>Saved meals</strong><button class="link-btn" onclick="mealForm()">+ New meal</button></div>
    ${DB.meals.map((m,i)=>`<div class="list-row"><div class="list-row-main"><div class="lr-title">${wtEsc(m.name)}</div><div class="lr-sub">${m.calories} kcal · ${m.protein}g protein</div></div>
    <button class="lr-icon-btn" aria-label="Edit ${wtEsc(m.name)}" onclick="mealForm(${i})">${ICONS.edit}</button><button class="chip" aria-label="Add ${wtEsc(m.name)} to today" onclick="addMeal(${i})">+ Today</button></div>`).join('')}
    <div class="stat-sub">${DB.nutrition.find(n=>n.date===todayStr())?.calories??'—'} kcal today</div>
    <button class="link-btn" onclick="repeatFood()">Repeat yesterday’s nutrition</button></div>`;
}
function mealForm(i=-1){
  const m=DB.meals[i]||{};
  openSheet(`<div class="sheet-header"><h2>${i<0?'New saved meal':'Edit saved meal'}</h2><button class="sheet-close" aria-label="Close" onclick="closeSheet()">×</button></div>
    <form class="nutrition-editor" novalidate onsubmit="event.preventDefault();saveMeal(${i})">
      <div class="nutrition-fields meal-fields">
        ${['name','calories','protein','fiber'].map(k=>`<div class="field">
          <label for="meal-${k}">${k==='name'?'Meal name':capitalize(k)}${metrics[k]?` <span>${metrics[k]}</span>`:''}</label>
          <input id="meal-${k}" type="${k==='name'?'text':'number'}" ${k==='name'?'':'inputmode="decimal" step="any"'} value="${wtEsc(m[k])}">
        </div>`).join('')}
      </div>
      <button class="btn btn-primary" type="submit">Save meal</button>
    </form>
    ${i>=0?`<button class="btn btn-danger-outline" style="margin-top:12px" onclick="rememberDeletion();DB.meals.splice(${i},1);saveDB();closeSheet();render()">Delete meal</button>`:''}`);
}
function saveMeal(i){
  const m={name:byId('meal-name').value.trim()};
  if(!m.name) return alert('Enter a meal name.');
  for(const k of ['calories','protein','fiber']){
    const value=byId('meal-'+k).value;
    if((k!=='fiber'&&!value)||+value<0) return alert('Enter calories and protein as non-negative numbers.');
    if(value) m[k]=+value;
  }
  DB.meals[i<0?DB.meals.length:i]=m;
  saveDB();closeSheet();render();
}
function todayNutrition(){
  let n=DB.nutrition.find(e=>e.date===todayStr());
  if(!n){n={id:uid(),date:todayStr()};DB.nutrition.push(n)}
  return n;
}
function addMeal(i){
  const n=todayNutrition(),m=DB.meals[i];
  for(const k of ['calories','protein','fiber']) if(m[k]!=null)n[k]=round1((n[k]||0)+m[k]);
  saveDB();render();
}
function repeatFood(){
  const y=DB.nutrition.find(n=>n.date===offsetDay(-1));
  const keys=['calories','protein','fiber','water'];
  if(!y||!keys.some(k=>y[k]!=null))return alert('No nutrition logged yesterday.');
  if(!confirm('Replace today’s calories, protein, fiber and water with yesterday’s values? Sleep and steps stay unchanged.'))return;
  const n=todayNutrition();
  for(const k of keys)n[k]=y[k]??null;
  saveDB();render();
}

let undoSnapshot,undoTimeout,deleting=false;
function rememberDeletion(){
  deleting=true; undoSnapshot=JSON.stringify(DB);
  clearTimeout(undoTimeout);
  byId('undo').hidden=false;
  undoTimeout=setTimeout(clearUndo,8000);
}
function clearUndo(){
  undoSnapshot=null;
  byId('undo').hidden=true;
}
function clearSession(){
  workoutState={exercises:{},dates:{},cols:{},loaded:{}};
  selectedStrengthExercise=STRENGTH_EXERCISES[0];
  if(route.tab==='workout')route.params={};
  calendarOpen=false;selectedDay=todayStr();month=selectedDay.slice(0,7);
  clearUndo();
}
function undoDelete(){
  if(!undoSnapshot)return;
  DB=JSON.parse(undoSnapshot);
  clearSession();saveDB();render();
}
function exportBackup(){
  const date=todayStr();
  const {nativeStepCheckpoint,...data}=DB;
  const blob=new Blob([JSON.stringify({version:1,data:{...data,lastBackup:date}})],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download='FORM-'+date+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  DB.lastBackup=date;saveDB();render();
}
function validateBackup(file){
  const check=ok=>{if(!ok)throw Error('Invalid backup')};
  const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
  const str=v=>typeof v==='string';
  const day=v=>str(v)&&/^\d{4}-\d\d-\d\d$/.test(v)&&offsetDay(0,v)===v;
  const nums=(o,keys)=>keys.every(k=>o[k]==null||Number.isFinite(o[k]));
  check(obj(file)&&(!('version' in file)||file.version===1));
  const d=file.version===1?file.data:file;
  check(obj(d)&&obj(d.plans)&&obj(d.settings));
  const types=sessionTypes;
  const validPlans = plans=>obj(plans) && Object.keys(plans).length===types.length &&
    types.every(t=>Array.isArray(plans[t]) && plans[t].every(str));
  check(validPlans(d.plans) && (!d.previousPlans || validPlans(d.previousPlans)));
  check(d.rotationVersion==null || d.rotationVersion===1);
  check(['dark','light','system'].includes(d.settings.theme)&&['calorieTarget','proteinTarget','waterTarget'].every(k=>Number.isFinite(d.settings[k])));
  const targets=d.settings.workoutSetTargets;
  check(targets==null || (obj(targets) && Object.entries(targets).every(([type,lifts])=>types.includes(type) && obj(lifts)
    && Object.values(lifts).every(n=>Number.isInteger(n) && n>=1 && n<=WT_MAX_COLS))));
  check(nums(d.settings,['sleepTarget','fiberTarget','stepsTarget'])&&(!d.lastBackup||day(d.lastBackup))&&nums(d,['restUntil']));
  for(const k of ['weights','workouts','nutrition','runs','measurements','checkins','restDays']){
    check(Array.isArray(d[k])&&d[k].every(e=>obj(e)&&day(e.date)&&str(e.id)&&/^[\w-]+$/.test(e.id)));
    check(new Set(d[k].map(e=>e.id)).size===d[k].length);
  }
  const data={...DEFAULT_DB(),...d,rotationVersion:d.rotationVersion,settings:{...DEFAULT_DB().settings,...d.settings}};
  check([data.drafts,data.meals,data.ranges].every(Array.isArray));
  for(const w of [...data.workouts,...data.drafts]){
    check(w.finished==null || typeof w.finished==='boolean');
    check(day(w.date)&&types.includes(w.type)&&Array.isArray(w.exercises));
    for(const e of w.exercises){
      check(str(e.name)&&Array.isArray(e.sets)&&(e.notes==null||str(e.notes)));
      for(const s of e.sets)check([s.weight,s.reps].every(v=>Number.isFinite(v)||(v===''&&data.drafts.includes(w)))&&nums(s,['rir']));
    }
  }
  check(data.weights.every(e=>Number.isFinite(e.weight)));
  check(data.nutrition.every(e=>nums(e,Object.keys(metrics))));
  check(data.runs.every(e=>[e.distance,e.time,e.pace].every(Number.isFinite)&&nums(e,['difficulty','walkBreaks'])&&(e.notes==null||str(e.notes))));
  for(const e of [...data.checkins,...data.measurements]){
    check(nums(e,['waist','weight','arm','forearm','chest','thigh']));
    for(const k of ['photoFront','photoSide','photoBack'])check(e[k]==null||(str(e[k])&&/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/]+=*$/.test(e[k])));
    for(const k of ['improvement','weakness','goal'])check(e[k]==null||str(e[k]));
  }
  check(data.meals.every(m=>str(m.name)&&Number.isFinite(m.calories)&&Number.isFinite(m.protein)&&nums(m,['fiber'])));
  check(data.ranges.every(r=>str(r.name)&&Number.isInteger(r.low)&&Number.isInteger(r.high)&&r.low>0&&r.high>=r.low));
  return upgradePlans(data);
}
async function importBackup(input){
  const file=input.files[0];input.value='';
  if(!file)return;
  let data;
  try{data=validateBackup(JSON.parse(await file.text()))}
  catch{return alert('Invalid FORM JSON backup. Your data is unchanged.')}
  if(!confirm(`Replace all local records and settings with this backup (${data.workouts.length} workouts, ${data.nutrition.length} nutrition entries)? Export your current data first if needed.`))return;
  document.body.inert=true;
  try{
    await prepareNativeStepRestore(data);
    await saveQueue;
    await window.storage.set(STORAGE_KEY,JSON.stringify(data),false);
    DB=data;clearSession();setTheme();render();
    alert('Backup restored.');
  }catch{alert('Restore failed. Check available storage.')}
  finally{document.body.inert=false}
}
function photoComparison(){
  const photos=DB.checkins.flatMap(c=>['Front','Side','Back'].filter(k=>c['photo'+k]).map(k=>({label:c.date+' · '+k,src:c['photo'+k]}))).sort((a,b)=>a.label.localeCompare(b.label));
  if(photos.length<2)return '';
  const last=photos.findLastIndex(p=>p.label.split(' · ')[1]===photos[0].label.split(' · ')[1])||photos.length-1;
  return `<details class="card"><summary>Compare photos</summary><div class="btn-row">
    ${[0,last].map((idx,i)=>`<div style="width:48%"><select aria-label="Photo ${i+1}" style="width:100%;margin:12px 0" onchange="byId('compare-${i}').src=this.selectedOptions[0].dataset.src">
    ${photos.map((p,j)=>`<option data-src="${p.src}" ${idx===j?'selected':''}>${p.label}</option>`).join('')}</select>
    <img id="compare-${i}" style="width:100%" src="${photos[idx].src}" alt="Progress photo"></div>`).join('')}</div></details>`;
}


function removeWeight(id){
  rememberDeletion();
  DB.weights=DB.weights.filter(w=>w.id!==id);
  saveDB();render();
}
function upsertRecord(table,entry){
  const i=DB[table].findIndex(e=>e.id===entry.id);
  if(i<0)DB[table].push(entry);
  else DB[table][i]=entry;
}
function editRecord(table,id){
  const record=DB[table].find(e=>e.id===id);
  const body=['waist','arm','forearm','chest','thigh'];
  const [open,prefix,keys]={
    runs:[openQuickRun,'run',['dist','time','walk','notes']],
    measurements:[openMeasurementForm,'ms',body],
    checkins:[openCheckinForm,'ci',[...body,'weight','improve','weak','goal']]
  }[table];
  open();
  byId('sheet-body').dataset.edit=id;
  const aliases={dist:'distance',walk:'walkBreaks',improve:'improvement',weak:'weakness'};
  for(const k of ['date',...keys])byId(prefix+'-'+k).value=record[aliases[k]||k]??'';
  if(table==='runs')setDiff(record.difficulty);
  if(table==='checkins'){
    for(const k of Object.keys(checkinPhotos)){
      checkinPhotos[k]=record[k]||null;
      if(record[k]){
        const slot=byId('slot-'+k);
        slot.querySelector('span').remove();
        const img=new Image();
        img.src=record[k];slot.prepend(img);
      }
    }
  }
}
