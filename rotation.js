// Keep the original storage keys so old logs and backups still match their sessions.
const rotation = {
  'Push A': {
    label: 'Push 1', focus: 'Chest',
    lifts: [
      ['Low-Incline DB Press', 4, 6, 10],
      ['Flat DB Bench Press', 2, 8, 12],
      ['Pec Deck Fly', 2, 12, 15],
      ['Seated DB Shoulder Press', 2, 8, 12],
      ['Cable Lateral Raise', 2, 12, 20],
      ['Cable Triceps Extension', 2, 10, 15],
      ['Skull Crushers', 2, 10, 15]
    ]
  },
  'Pull A': {
    label: 'Pull 1', focus: 'Lats',
    lifts: [
      ['Neutral-Grip Lat Pulldown', 4, 8, 12],
      ['Single-Arm Cable Lat Row', 2, 10, 15],
      ['Seated Cable Row', 3, 8, 12],
      ['Reverse Pec Deck', 2, 12, 20],
      ['Hyperextensions', 2, 12, 15],
      ['Meadows Curls', 2, 10, 15],
      ['Hammer Curl', 2, 10, 15]
    ]
  },
  'Legs A': {
    label: 'Legs 1', focus: 'Quads & abs',
    lifts: [
      ['Leg Press', 4, 8, 12],
      ['Leg Extension', 3, 10, 15],
      ['DB Romanian Deadlift', 2, 8, 12],
      ['Seated Leg Curl', 2, 10, 15],
      ['Standing Calf Raise', 3, 10, 20],
      ['Cable Crunch', 3, 10, 15]
    ]
  },
  'Push B': {
    label: 'Push 2', focus: 'Shoulders',
    lifts: [
      ['Seated DB Shoulder Press', 3, 8, 12],
      ['Low-Incline DB Press', 3, 6, 10],
      ['Cable Lateral Raise', 4, 12, 20],
      ['Pec Deck Fly', 2, 12, 15],
      ['Cable Triceps Extension', 2, 10, 15],
      ['Skull Crushers', 2, 10, 15]
    ]
  },
  'Pull B': {
    label: 'Pull 2', focus: 'Mid-back',
    lifts: [
      ['Seated Cable Row', 4, 8, 12],
      ['Neutral-Grip Lat Pulldown', 3, 8, 12],
      ['Single-Arm Cable Lat Row', 2, 10, 15],
      ['Reverse Pec Deck', 2, 12, 20],
      ['Dumbbell Shrugs', 2, 10, 15],
      ['Preacher Curls', 2, 8, 12],
      ['Hammer Curl', 2, 10, 15]
    ]
  },
  'Legs B': {
    label: 'Legs 2', focus: 'Hamstrings, glutes & abs',
    lifts: [
      ['DB Romanian Deadlift', 3, 8, 12],
      ['Seated Leg Curl', 3, 10, 15],
      ['Leg Press', 2, 8, 12],
      ['Leg Extension', 2, 10, 15],
      ['Standing Calf Raise', 3, 10, 20],
      ['Cable Crunch', 3, 10, 15]
    ]
  }
};
const sessionTypes = Object.keys(rotation);
const liftRanges = new Map();
for (const {lifts} of Object.values(rotation)) {
  for (const [name, , low, high] of lifts) liftRanges.set(name, {low, high});
}
function rotationPlans() {
  return Object.fromEntries(sessionTypes.map(type => [type, rotation[type].lifts.map(lift => lift[0])]));
}
function upgradePlans(data) {
  if (data.rotationVersion === 1) return data;
  data.previousPlans = data.plans;
  for (const entry of [...data.workouts, ...data.drafts]) entry.legacy = true;
  data.plans = rotationPlans();
  data.rotationVersion = 1;
  return data;
}
function plannedSets(type, name) {
  const custom = DB.settings.workoutSetTargets?.[type]?.[name];
  if (Number.isInteger(custom) && custom >= 1 && custom <= WT_MAX_COLS) return custom;
  return rotation[type].lifts.find(lift => lift[0] === name)?.[1] ?? 2;
}
function prescription(type, name) {
  const {low, high} = repRange(name);
  const side = name === 'Single-Arm Cable Lat Row' ? ' per side' : '';
  return `${plannedSets(type, name)} × ${low}–${high}${side}`;
}
function sessionName(type) {
  return rotation[type].label + ' · ' + rotation[type].focus;
}

// Use the most recent training date so corrections to older days don't skip a session.
function nextSession(date = todayStr()) {
  let last;
  for (const workout of DB.workouts) {
    if (workout.finished && workout.date <= date && (!last || workout.date >= last.date)) last = workout;
  }
  const index = last ? sessionTypes.indexOf(last.type) + 1 : 0;
  return sessionTypes[index % sessionTypes.length];
}
function sessionForDay(date) {
  return DB.drafts.findLast(d => d.date === date)?.type ||
    DB.workouts.findLast(w => w.date === date)?.type || nextSession(date);
}
function restSuggestion(date) {
  const day = new Date(date + 'T12:00:00').getDay();
  return day === 0 || day === 4;
}
function todayWorkout() {
  const date = todayStr();
  const draft = DB.drafts.findLast(d => d.date === date);
  const logged = DB.workouts.findLast(w => w.date === date);
  const rest = DB.restDays.some(r => r.date === date);
  const type = draft?.type || nextSession();
  const finished = logged && !draft;
  const usualRest = !logged && !draft && !rest && restSuggestion(date);
  const title = draft ? 'In progress' : finished ? 'Workout complete' :
    rest ? 'Rest day logged' : usualRest ? 'Usual rest day' : 'Next workout';
  const label = draft ? 'Resume' : finished ? 'Edit' : 'Start';
  const openType = finished ? logged.type : type;
  return `<div class="card session-overview">
    <div class="card-title-row"><p class="card-title">${title}</p>
      ${!logged && !draft ? restButton(date) : ''}</div>
    ${finished ? `<div class="session-status">${sessionName(logged.type)} · ${logged.exercises.length} exercises</div>` : ''}
    <strong>${finished || rest || usualRest ? 'Up next · ' : ''}${sessionName(type)}</strong>
    <button class="btn btn-primary" onclick="chooseDay(todayStr(),'${openType}')">${label} ${rotation[openType].label}</button>
    ${resumeEarlier(date)}
  </div>`;
}
function restButton(date) {
  const rest = DB.restDays.some(r => r.date === date);
  return `<button class="link-btn" onclick="${rest ? 'unmarkRestDay' : 'markRestDay'}('${date}')">${rest ? 'Undo rest' : 'Mark rest day'}</button>`;
}
function resumeEarlier(date) {
  const draft = DB.drafts.findLast(d => d.date < date && !d.legacy);
  return draft ? `<button class="link-btn" onclick="chooseDay('${draft.date}','${draft.type}')">Resume ${rotation[draft.type].label} · ${fmtDate(draft.date)}</button>` : '';
}
function sessionHeader(type, date) {
  const saved = DB.workouts.find(w => w.type === type && w.date === date);
  const draft = DB.drafts.some(d => d.type === type && d.date === date);
  const rest = DB.restDays.some(r => r.date === date);
  const canRest = !DB.workouts.some(w => w.date === date) && !DB.drafts.some(d => d.date === date);
  const description = saved?.finished && draft ? 'Editing saved workout' :
    saved && !draft ? 'Completed · Next up ' + rotation[nextSession()].label :
    draft ? 'In progress' : rest ? 'Rest logged · Train if you choose' :
    canRest && restSuggestion(date) ? 'Usual rest day · Train if you choose' :
    type === nextSession(date) ? 'Next workout' : 'Selected workout';
  return `<div class="card session-overview">
    <div class="card-title-row">
      <span class="session-status" id="session-status">${description}</span>
      <input type="date" aria-label="Workout date" class="wt-date" value="${date}" max="${todayStr()}" onchange="wtSetDate(this.value)">
    </div>
    <select class="session-choice" aria-label="Choose workout" onchange="chooseDay(selectedDay,this.value)">
      ${sessionTypes.map(key => `<option value="${key}" ${key === type ? 'selected' : ''}>${sessionName(key)}</option>`).join('')}
    </select>
    <progress id="session-progress" max="1" value="0" aria-label="Sets logged"></progress>
    <div class="session-line">
      <span id="session-count"></span>
      <span>
        <span id="rest-option">${canRest ? restButton(date) : ''}</span>
        <button class="btn btn-primary btn-sm save-workout-edits" id="save-workout-edits" onclick="finishDraft(${sessionTypes.indexOf(type)})" ${saved?.finished && draft?'':'hidden'}>Save changes</button>
      </span>
    </div>
    ${date === todayStr() ? resumeEarlier(date) : ''}
  </div>`;
}
function completeSet(set) {
  return set.weight !== '' && set.reps > 0;
}
function updateSessionProgress(type) {
  if (!byId('session-progress')) return;
  let done = 0, total = 0;
  workoutState.exercises[type].forEach((row, i) => {
    const count = row.sets.filter(completeSet).length;
    const goal = plannedSets(type, row.name);
    done += Math.min(count, goal);
    total += goal;
    const badge = byId('lift-count-' + i);
    if (badge) {
      badge.textContent = count >= goal ? '✓ ' + count : count + '/' + goal;
      badge.classList.toggle('complete', count >= goal);
    }
  });
  byId('session-count').textContent = `${done} of ${total} planned sets`;
  byId('session-progress').max = total || 1;
  byId('session-progress').value = done;
}
function targetLabel(target) {
  return target.increase ? 'Smallest weight increase × ' + target.reps : target.weight + ' kg × ' + target.reps;
}
function workoutSetInput(ti, ri, si, field, name, value, previous) {
  const weight = field === 'weight';
  const label = weight ? 'kg' : 'reps';
  const args = `${ti},${ri},${si},'${field}',this`;
  return `<input type="text" class="wt-in" inputmode="${weight?'decimal':'numeric'}" autocomplete="off" enterkeyhint="next"
    aria-label="${wtEsc(name)} set ${si+1} ${label}" data-t="${ti}" data-r="${ri}" data-c="${si*2+Number(!weight)}"
    placeholder="${wtEsc(previous ?? label)}" value="${wtEsc(value)}"
    oninput="if(!event.isComposing)wtSet(${args})" oncompositionend="wtSet(${args})" onblur="wtCommitInput(${args})">`;
}
function setFields(ti, ri, si, row, previous) {
  const fields = ['weight', 'reps'].map(field=>
    workoutSetInput(ti,ri,si,field,row.name,row.sets[si]?.[field],previous?.sets[si]?.[field]));
  return `<div class="set-line"><span>${si+1}</span>${fields.join('')}</div>`;
}
const cues = {
  'Seated Cable Row': 'Medium grip · Elbows about 45° out · Pull toward upper abs.',
  'Single-Arm Cable Lat Row': 'Elbow close to your side · Pull toward your hip. Log each pair once.',
  'Hyperextensions': 'Enter 0 kg for body weight.',
  'Low-Incline DB Press': 'Use the same low incline each time. Log kg per dumbbell.'
};
function liftCard(type, ti, row, ri, expanded) {
  const date = workoutState.dates[type];
  const previous = getPrevExerciseSets(row.name, date, type);
  const pb = getPB(row.name);
  const target = suggestNextTarget(row.name, date, type);
  const count = Math.max(plannedSets(type, row.name), row.sets.length);
  return `<details class="lift-card" id="lift-${ri}" ${expanded ? 'open' : ''}>
    <summary><span>${wtEsc(row.name)}<small>${prescription(type, row.name)}</small></span><span class="lift-count" id="lift-count-${ri}"></span></summary>
    <div class="lift-body">
      ${cues[row.name] ? `<div class="lift-cue">${cues[row.name]}</div>` : ''}
      ${previous ? `<div class="session-line"><span>Last · ${previous.sets.map(s=>s.weight+'×'+s.reps).join(' / ')}</span>
        <button class="link-btn" onclick="wtCopyLast(${ti},${ri})">Copy last</button></div>` : ''}
      <div class="session-line lift-actions">
        <button class="link-btn" onclick="extraSet(${ti},${ri})">+ Add set</button>
        <button class="link-btn" onclick="exerciseDetails(${ti},${ri})">Sets & range</button>
      </div>
      <div class="set-line set-labels"><span>Set</span><span>kg</span><span>Reps</span></div>
      <div id="fields-${ri}">${Array.from({length:count}, (_, si) => setFields(ti,ri,si,row,previous)).join('')}</div>
      ${target ? `<div class="lift-cue">Target · ${targetLabel(target)} ${pb ? ' · Best ' + pb.weight + ' kg' : ''}</div>` : ''}
      <input class="lift-notes" aria-label="Notes for ${wtEsc(row.name)}" placeholder="Notes" value="${wtEsc(row.notes)}" oninput="wtNote(${ti},${ri},this.value)">
    </div>
  </details>`;
}
function extraSet(ti, ri) {
  const fields = byId('fields-' + ri);
  const row = workoutState.exercises[wtType(ti)][ri];
  if (fields.childElementCount >= WT_MAX_COLS) return;
  fields.insertAdjacentHTML('beforeend', setFields(ti, ri, fields.childElementCount, row));
  fields.lastElementChild.querySelector('input').focus();
}
function renderLifts(type, ti) {
  const rows = workoutState.exercises[type];
  const first = rows.findIndex(row => row.sets.filter(completeSet).length < plannedSets(type, row.name));
  return `<div id="wt-${ti}">${rows.map((row,i) => liftCard(type, ti, row, i, i === first)).join('')}
    <button class="link-btn" onclick="wtAddRow(${ti})">+ Exercise</button></div>`;
}
