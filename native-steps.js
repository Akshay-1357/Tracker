let nativeStepsSnapshot = null;
let nativeStepsRequest = null;
let nativeStepsBusy = false;
let nativeStepsMessage = '';

function androidSteps(){
  const capacitor = window.Capacitor;
  return capacitor?.getPlatform?.()==='android' && capacitor.isPluginAvailable('FormSteps')
    ? capacitor.Plugins.FormSteps : null;
}

function reconcileNativeSteps(db, snapshot){
  const {source,counts} = snapshot;
  const checkpoint = db.nativeStepCheckpoint;
  const previous = checkpoint?.source===source ? checkpoint.counts : {};
  let changed = !checkpoint || checkpoint.source!==source;
  let totalsChanged = false;
  const next = {...previous};
  for(const [date,count] of Object.entries(counts)){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isSafeInteger(count) || count<0) continue;
    const before = previous[date]??0;
    if(count===before) continue;
    changed = true;
    next[date] = count;
    // A new native store attached to an existing journal starts at its current baseline.
    if((checkpoint && checkpoint.source!==source) || count<before) continue;
    let entry = db.nutrition.find(item=>item.date===date);
    const current = Number.isFinite(entry?.steps) ? entry.steps : 0;
    const total = Math.max(0,current)+count-before;
    if(!Number.isFinite(total) || total>Number.MAX_SAFE_INTEGER) continue;
    if(!entry){
      entry = {id:uid(),date};
      db.nutrition.push(entry);
    }
    entry.steps = total;
    totalsChanged = true;
  }
  if(changed) db.nativeStepCheckpoint = {source,counts:next};
  return {changed,totalsChanged};
}

function refreshNativeSteps(){
  const tracker = androidSteps();
  if(!tracker) return Promise.resolve();
  if(nativeStepsRequest) return nativeStepsRequest;
  nativeStepsRequest = (async()=>{
    const previous = nativeStepsSnapshot;
    let snapshot;
    try{
      snapshot = await tracker.getSnapshot();
      nativeStepsSnapshot = snapshot;
    }catch{
      // Activity transitions can interrupt a bridge call. Retry on the next refresh.
      return;
    }
    if(previous?.permission===false && snapshot.permission) nativeStepsMessage = '';
    if(document.body.inert) return;
    const {changed,totalsChanged} = reconcileNativeSteps(DB,snapshot);
    if(changed) saveDB(true);
    if(document.hidden || byId('overlay').classList.contains('open')) return;
    if(totalsChanged && (route.tab==='today'||route.tab==='steps')){
      const control = document.activeElement?.id;
      renderContent();
      if(control) byId(control)?.focus({preventScroll:true});
    }else if(previous?.state!==snapshot.state || previous?.available!==snapshot.available ||
             previous?.permission!==snapshot.permission || previous?.error!==snapshot.error){
      updateNativeStepControls();
    }
  })().finally(()=>{nativeStepsRequest=null;});
  return nativeStepsRequest;
}

function initNativeSteps(){
  const tracker = androidSteps();
  if(!tracker) return;
  const refresh = ()=>{if(!document.hidden) refreshNativeSteps();};
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('focus',refresh);
  setInterval(refresh,4000);
  refresh();
  tracker.setup().catch(error=>{
    nativeStepsMessage = error?.message || 'Android could not set up automatic step tracking.';
  }).finally(()=>{
    refresh();
    updateNativeStepControls();
  });
}

async function prepareNativeStepRestore(data){
  delete data.nativeStepCheckpoint;
  const tracker = androidSteps();
  if(!tracker) return;
  // Rebase a restore on this device, never on a checkpoint from an exported file.
  try{
    const {source,counts} = await tracker.getSnapshot();
    data.nativeStepCheckpoint = {source,counts};
  }catch{
    data.nativeStepCheckpoint = {source:null,counts:{}};
  }
}

function renderNativeStepControls(){
  const snapshot = nativeStepsSnapshot;
  if(!snapshot) return '<p class="steps-note stat-sub">Checking the Android step sensor…</p>';
  if(!snapshot.available) return '<p class="steps-note stat-sub">This phone has no Android step detector.</p>';
  const state = snapshot.state;
  const primary = !snapshot.permission ? ['allowActivity','Allow activity access'] :
    state==='tracking' ? ['pause','Pause'] : state==='paused' ? ['resume','Resume'] : null;
  const message = nativeStepsMessage || snapshot.error;
  const label = !snapshot.permission ? 'Physical activity permission is needed' :
    state==='tracking' ? 'Tracking' : state==='paused' ? 'Paused' : message ? 'Tracking unavailable' : 'Starting automatically…';
  return `<p class="steps-note stat-sub" role="status">${label}</p>
    ${primary ? `<button id="steps-command-${primary[0]}" type="button" class="btn btn-primary steps-command"
      ${nativeStepsBusy?'disabled':''} onclick="changeNativeStepState('${primary[0]}')">${primary[1]}</button>` : ''}
    ${message ? `<p class="steps-note stat-sub" role="status">${wtEsc(message)}</p>` : ''}`;
}

function updateNativeStepControls(){
  const controls = byId('steps-native-controls');
  if(controls) controls.innerHTML = renderNativeStepControls();
}

async function changeNativeStepState(command){
  const tracker = androidSteps();
  if(!tracker || nativeStepsBusy || !['pause','resume','allowActivity'].includes(command)) return;
  nativeStepsBusy = true;
  nativeStepsMessage = '';
  updateNativeStepControls();
  const expected = {pause:'paused',resume:'tracking'}[command];
  try{
    await tracker[command]();
    if(!expected){
      await refreshNativeSteps();
      return;
    }
    for(let attempt=0;attempt<5;attempt++){
      await new Promise(resolve=>setTimeout(resolve,250));
      await refreshNativeSteps();
      if(nativeStepsSnapshot?.state===expected || nativeStepsSnapshot?.error) break;
    }
    if(nativeStepsSnapshot?.state!==expected && !nativeStepsSnapshot?.error){
      nativeStepsMessage = 'Android has not confirmed the change yet.';
    }
  }catch(error){
    nativeStepsMessage = error?.message || 'Could not change Android step tracking.';
  }finally{
    nativeStepsBusy = false;
    updateNativeStepControls();
  }
}
