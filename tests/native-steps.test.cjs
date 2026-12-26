const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const context = vm.createContext({uid:()=> 'new-entry'});
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','native-steps.js'),'utf8'),context);
const reconcile = context.reconcileNativeSteps;
const day = '2026-12-26';

test('native snapshots add only new steps and preserve Nutrition fields',()=>{
  const db = {nutrition:[{date:day,steps:1200,protein:90}]};
  const snapshot = {source:'device-a',counts:{[day]:10}};
  assert.equal(reconcile(db,snapshot).totalsChanged,true);
  assert.equal(db.nutrition[0].steps,1210);
  assert.equal(reconcile(db,snapshot).changed,false);
  assert.equal(db.nutrition[0].steps,1210);
  db.nutrition[0].steps = 1000;
  reconcile(db,{source:'device-a',counts:{[day]:14}});
  assert.equal(db.nutrition[0].steps,1004);
  assert.equal(db.nutrition[0].protein,90);
  assert.equal(db.nutrition.length,1);
});

test('a restored journal rebases and late native increments get the correct date',()=>{
  const nextDay = '2026-12-27';
  const db = {nutrition:[{date:day,steps:600}],nativeStepCheckpoint:{source:null,counts:{}}};
  reconcile(db,{source:'device-b',counts:{[day]:40}});
  assert.equal(db.nutrition[0].steps,600);
  reconcile(db,{source:'device-b',counts:{[day]:41,[nextDay]:2}});
  assert.equal(db.nutrition[0].steps,601);
  assert.equal(db.nutrition[1].date,nextDay);
  assert.equal(db.nutrition[1].steps,2);
});

test('Android shows Pause or Resume and keeps step history read-only',()=>{
  const ui = vm.createContext({
    DB:{settings:{stepsTarget:8000},nutrition:[{date:day,steps:1200}]},
    ICONS:{chev:'›'},
    route:{params:{}},
    todayStr:()=>day,
    offsetDay:offset=>offset===0 ? day : `2026-12-${26+offset}`,
    fmtDate:date=>date===day ? 'Today' : date,
    window:{Capacitor:{getPlatform:()=> 'android',isPluginAvailable:()=>true,Plugins:{FormSteps:{}}}}
  });
  for(const file of ['native-steps.js','steps.js']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),ui);
  }
  vm.runInContext("nativeStepsSnapshot={available:true,permission:true,state:'tracking'}",ui);
  const active = ui.renderSteps();
  assert.match(active,/steps-command-pause/);
  assert.doesNotMatch(active,/Start tracking|Edit steps|steps-command-stop|onclick="editSteps\(/);
  assert.match(active,/<div class="steps-history-row">/);
  vm.runInContext("nativeStepsSnapshot.state='paused'",ui);
  assert.match(ui.renderSteps(),/steps-command-resume/);

  delete ui.window.Capacitor;
  assert.match(ui.renderSteps(),/Edit steps/);
  assert.match(ui.renderSteps(),/<button type="button" class="steps-history-row"/);
});
