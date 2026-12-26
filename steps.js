const STEPS_ICON = `<svg class="steps-icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
  <ellipse cx="8" cy="13" rx="2.6" ry="4.2" transform="rotate(-18 8 13)"/>
  <path d="m9 19 .4 2"/>
  <ellipse cx="16" cy="7" rx="2.6" ry="4.2" transform="rotate(18 16 7)"/>
  <path d="m15 13-.4 2"/>
</svg>`;

const stepNumbers = new Intl.NumberFormat();
const stepCountText = count => stepNumbers.format(count);

function stepsOn(date){
  const count = DB.nutrition.find(entry=>entry.date===date)?.steps;
  return Number.isFinite(count) && count>=0 ? count : null;
}

function renderStepsSummary(date){
  const count = stepsOn(date);
  const goal = DB.settings.stepsTarget;
  return `<button type="button" class="card steps-summary" onclick="go('steps')">
    <span class="steps-summary-icon">${STEPS_ICON}</span>
    <span class="steps-summary-text">
      <span class="card-title">Steps today</span>
      <span class="stat-value">${count!==null ? stepCountText(count) : androidSteps() ? '—' : 'Log steps'}</span>
      ${goal ? `<span class="stat-sub">${stepCountText(goal)} step goal</span>` : ''}
    </span>
    <span aria-hidden="true">${ICONS.chev}</span>
  </button>`;
}

function renderSteps(){
  const today = todayStr();
  const count = stepsOn(today);
  const goal = DB.settings.stepsTarget;
  const progress = goal>0 ? Math.min(100,100*(count??0)/goal) : 0;
  const goalStatus = !goal ? 'No daily goal set' : (count??0)>=goal ? 'Goal reached' : `${stepCountText(goal-(count??0))} to go`;
  return `<div class="steps-page">
    <section class="card" aria-labelledby="steps-today-heading">
      <div class="card-title-row">
        <h2 class="card-title" id="steps-today-heading">Today</h2>
        <button id="steps-goal-button" class="btn btn-sm" onclick="editStepsGoal()">${goal?'Edit goal':'Set goal'}</button>
      </div>
      <div class="steps-ring" style="--steps-progress:${progress}%">
        <div class="steps-ring-center">
          <span class="steps-total">${count===null?'—':stepCountText(count)}</span>
          <span class="stat-sub">${count!==null?'Steps': 'No steps logged'}</span>
          ${goal ? `<span class="stat-sub">Goal ${stepCountText(goal)}</span>` : ''}
        </div>
      </div>
      <p class="steps-note stat-sub">${goalStatus}</p>
      ${androidSteps() ? `<div id="steps-native-controls">${renderNativeStepControls()}</div>` : `
        <button id="steps-log-button" class="btn btn-primary steps-command" onclick="editSteps()">${count===null?'Log steps':'Edit steps'}</button>
        <p class="steps-note stat-sub">Automatic tracking requires the Android app.</p>`}
    </section>
    ${renderStepsHistory(route.params.stepDays??7,today,goal)}
  </div>`;
}

function renderStepsHistory(days,today,goal){
  const daily = Array.from({length:days},(_,index)=>{
    const date = offsetDay(index-days+1,today);
    return {date,count:stepsOn(date)};
  });
  const logged = daily.filter(({count})=>count!==null);
  const peak = Math.max(1,...logged.map(({count})=>count));
  const average = logged.length ? Math.round(logged.reduce((sum,{count})=>sum+count,0)/logged.length) : 0;
  const reached = logged.filter(({count})=>count>=goal).length;
  const native = androidSteps();
  return `<section class="card" aria-labelledby="steps-history-heading">
    <div class="card-title-row">
      <h2 id="steps-history-heading" class="card-title">Step history</h2>
      <div class="chip-row" role="group" aria-label="Step history period">
        ${[7,30].map(n=>`<button id="steps-period-${n}" class="chip ${n===days?'active':''}" aria-pressed="${n===days}" onclick="showStepsPeriod(${n})">${n} days</button>`).join('')}
      </div>
    </div>
    ${logged.length ? `
      <p class="stat-sub">Daily average <strong>${stepCountText(average)}</strong> across ${logged.length} logged ${logged.length===1?'day':'days'}${goal ? ` · Goal met on ${reached} ${reached===1?'day':'days'}` : ''}</p>
      <div class="bars steps-bars" aria-hidden="true">
        ${daily.map(({count})=>count===null
          ? '<span class="steps-missing" style="height:2px"></span>'
          : `<span style="height:max(4px,${100*count/peak}%)"></span>`).join('')}
      </div>
      <div class="card-title-row stat-sub"><span>${fmtDate(daily[0].date)}</span><span>Today</span></div>
      <ul class="steps-history-list">
        ${logged.reverse().map(({date,count})=>{
          const values = `<span>${fmtDate(date)}</span><span>${stepCountText(count)} steps${native?'':` <span aria-hidden="true">${ICONS.chev}</span>`}</span>`;
          return native ? `<li><div class="steps-history-row">${values}</div></li>` :
            `<li><button type="button" class="steps-history-row" onclick="editSteps('${date}')">${values}</button></li>`;
        }).join('')}
      </ul>
    ` : '<p class="stat-sub">No steps logged for this period.</p>'}
  </section>`;
}

function showStepsPeriod(days){
  route.params.stepDays = days;
  renderContent();
  byId(`steps-period-${days}`).focus();
}

function editSteps(date=todayStr()){
  if(androidSteps()) return;
  openSheet(`<div class="sheet-header"><h2>Daily steps</h2><button type="button" class="sheet-close" aria-label="Close" onclick="closeSheet()">${ICONS.close}</button></div>
    <form onsubmit="event.preventDefault();saveSteps()">
      <div class="field">
        <label for="steps-date">Date</label>
        <input id="steps-date" type="date" required value="${date}" max="${todayStr()}" onchange="loadStepsField()">
      </div>
      <div class="field">
        <label for="steps-count">Total steps</label>
        <input id="steps-count" type="number" inputmode="numeric" min="0" max="${Number.MAX_SAFE_INTEGER}" step="1" required>
      </div>
      <button type="submit" class="btn btn-primary">Save steps</button>
      <div id="steps-clear" hidden style="margin-top:10px"><button type="button" class="btn btn-danger-outline" onclick="saveSteps(true)">Remove steps</button></div>
    </form>`);
  loadStepsField();
  byId('steps-count').focus();
}

function loadStepsField(){
  const count = stepsOn(byId('steps-date').value);
  byId('steps-count').value = count??'';
  byId('steps-clear').hidden = count===null;
}

function saveSteps(remove=false){
  if(androidSteps()) return;
  const dateField = byId('steps-date');
  const countField = byId('steps-count');
  if(!dateField.reportValidity() || (!remove && !countField.reportValidity())) return;
  const date = dateField.value;
  const count = countField.valueAsNumber;
  const index = DB.nutrition.findIndex(entry=>entry.date===date);
  const entry = DB.nutrition[index];
  if(remove){
    if(!entry) return;
    rememberDeletion();
    delete entry.steps;
    if(Object.keys(metrics).every(key=>entry[key]==null)) DB.nutrition.splice(index,1);
  }else if(entry){
    entry.steps = count;
  }else{
    DB.nutrition.push({id:uid(),date,steps:count});
  }
  saveDB();
  closeSheet();
  renderContent();
  byId('steps-log-button').focus({preventScroll:true});
}

function editStepsGoal(){
  openSheet(`<div class="sheet-header"><h2>Daily step goal</h2><button type="button" class="sheet-close" aria-label="Close" onclick="closeSheet()">${ICONS.close}</button></div>
    <form onsubmit="event.preventDefault();saveStepsGoal()">
      <div class="field">
        <label for="steps-goal">Steps per day</label>
        <input id="steps-goal" type="number" inputmode="numeric" min="0" max="${Number.MAX_SAFE_INTEGER}" step="1" value="${DB.settings.stepsTarget||''}" aria-describedby="steps-goal-hint">
        <p class="stat-sub" id="steps-goal-hint">Leave blank to turn off the goal.</p>
      </div>
      <button type="submit" class="btn btn-primary">Save goal</button>
    </form>`);
  byId('steps-goal').focus();
}

function saveStepsGoal(){
  const field = byId('steps-goal');
  if(!field.reportValidity()) return;
  updateSetting('stepsTarget',field.value);
  closeSheet();
  renderContent();
  byId('steps-goal-button').focus({preventScroll:true});
}
