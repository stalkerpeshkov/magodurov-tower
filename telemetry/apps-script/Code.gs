/* Public anonymous receiver. No passwords, client tokens, Telegram data or request-body logging. */
var MAX_BODY_BYTES = 24576;
var MAX_ROWS = 50000;
function headers_() { return ['event_id','run_id','seq','type','received_at','occurred_at','started_at','game_version','hero_id','cleared','floor','duration_ms','active_ms','simulation_ms','state','finish_reason','enemy_id','location_id'].concat(TELEMETRY_CATALOG.counters).concat(['hero_json','equipment_json','items_json','consumables_json','consumables_used_json','enemies_json','snapshot_json']); }

function reply_(status, eventId) {
  return ContentService.createTextOutput(JSON.stringify({schema_version:1,status:status,event_id:eventId || null})).setMimeType(ContentService.MimeType.JSON);
}
function doGet() { return reply_('ready', null); } // Never exposes spreadsheet content or IDs.
function doPost(e) {
  var lock;
  try {
    var p = PropertiesService.getScriptProperties();
    if (p.getProperty('COLLECTION_ENABLED') !== 'true') return reply_('disabled');
    var body = e && e.postData && e.postData.contents;
    if (typeof body !== 'string' || body.length > MAX_BODY_BYTES || !e.postData.type || !/^text\/plain(?:;|$)/i.test(e.postData.type)) return reply_('rejected');
    if (Number(e.contentLength) > MAX_BODY_BYTES || Utilities.newBlob(body).getBytes().length > MAX_BODY_BYTES) return reply_('rejected');
    var event = JSON.parse(body);
    validate_(event, Date.now());
    lock = LockService.getScriptLock();
    if (!lock.tryLock(1500)) return reply_('retry', event.event_id);
    if (!budget_(p)) return reply_('limited', event.event_id);
    var sheet = SpreadsheetApp.openById(p.getProperty('SHEET_ID')).getSheetByName('Events');
    if (!sheet || sheet.getRange(1,1).getValue() !== 'event_id') return reply_('retry', event.event_id);
    var rows = sheet.getLastRow();
    // Durable deduplication. CacheService alone is not a dedupe database.
    if (rows > 1 && sheet.getRange(2,1,rows-1,1).createTextFinder(event.event_id).matchEntireCell(true).useRegularExpression(false).findNext()) return reply_('duplicate', event.event_id);
    if (rows >= MAX_ROWS) return reply_('full', event.event_id);
    var row = eventRow_(event, new Date().toISOString());
    ensureSize_(sheet, rows + 1, headers_().length);
    sheet.getRange(rows+1,1,1,row.length).setValues([row.map(safeCell_)]);
    SpreadsheetApp.flush();
    return reply_('accepted', event.event_id);
  } catch (_) {
    // Do not return or log attacker-controlled content, tokens, or full payloads.
    return reply_('rejected');
  } finally { if (lock && lock.hasLock()) lock.releaseLock(); }
}
function budget_(p) {
  var minute = Math.floor(Date.now()/60000), day = new Date().toISOString().slice(0,10);
  var data; try { data = JSON.parse(p.getProperty('INGEST_BUDGET') || '{}'); } catch (_) { data = {}; }
  if (data.day !== day) { data.day = day; data.daily = 0; }
  if (data.minute !== minute) { data.minute = minute; data.count = 0; }
  if (data.daily >= 2000 || data.count >= 60) return false;
  data.daily++; data.count++; p.setProperty('INGEST_BUDGET', JSON.stringify(data)); return true;
}
function assert_(value) { if (!value) throw new Error('Invalid telemetry'); }
function plain_(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function exact_(value, keys) {
  assert_(plain_(value));
  var found = Object.keys(value);
  assert_(found.length === keys.length && found.every(function(k) { return keys.indexOf(k) >= 0; }));
}
function number_(value, integer, max) { assert_(typeof value === 'number' && isFinite(value) && value >= 0 && value <= (max || 1e12) && (!integer || Number.isInteger(value))); }
function countMap_(map, ids, max) {
  assert_(plain_(map) && Object.keys(map).length <= ids.length);
  Object.keys(map).forEach(function(k) { assert_(ids.indexOf(k) >= 0); number_(map[k], true, max); });
}
function checkSpell_(id, rank) {
  assert_(typeof id === 'string' && Number.isInteger(rank) && TELEMETRY_CATALOG.spellRanks[id] === rank);
}
function validateMode_(x) {
  assert_(x.schema_version === 2 && (x.run_mode === 'normal' || x.run_mode === 'cheat'));
  var cheat = x.run_mode === 'cheat';
  assert_(x.cheat_code_active === cheat);
  if (cheat) {
    checkSpell_(x.cheat_code_id,x.cheat_code_rarity);
    assert_(x.cheat_code_source === 'found' || x.cheat_code_source === 'entered');
  } else {
    assert_(x.cheat_code_id === null && x.cheat_code_rarity === null && x.cheat_code_source === null);
  }
  if (x.type === 'secret_code_activated')
    assert_(cheat && x.seq === 1 && x.cleared === 0 && x.floor === 0 && x.state === 'ready' && x.enemy_id === null);
  if (x.type === 'secret_code_discovered') {
    var d = x.discovery;
    exact_(d,['id','rank','fresh','floor']);
    checkSpell_(d.id,d.rank);
    number_(d.floor,true,1000000);
    // The reward may have skipped the next floor before the discovery modal opens.
    assert_(!cheat && typeof d.fresh === 'boolean' && x.seq > 0 && d.floor > 0 && d.floor%50 === 0 &&
      x.floor === x.cleared && (x.state === 'reward' || x.state === 'ready') &&
      (d.floor === x.cleared ? TELEMETRY_CATALOG.bosses.indexOf(x.enemy_id) >= 0 :
        d.floor + 1 === x.cleared && x.counters.floors_skipped > 0));
  }
}
function validate_(x, now) {
  var c = TELEMETRY_CATALOG;
  var v2=x.schema_version===2, modes=['0.5.0','0.5.1','0.5.2','0.6.0','0.7.0','0.7.1','0.8.0','0.9.0'].indexOf(x.game_version)>=0;
  var modeKeys=modes?['run_mode','cheat_code_id','cheat_code_rarity','cheat_code_source','cheat_code_active']:[];
  if(['0.7.0','0.7.1','0.8.0','0.9.0'].indexOf(x.game_version)>=0 && x.build_stats!==undefined){
    modeKeys.push('build_stats');
    var sources=['fire','poison','blood','blast','thorns','counter'];
    var procs=['blast_procs','slow_procs','roast_procs','venom_procs','dressing_procs'];
    countMap_(x.build_stats,sources.concat(procs),1e12);
    var subtotal=sources.reduce(function(sum,key){return sum+(x.build_stats[key]||0);},0);
    assert_(subtotal<=x.counters.damage_dealt);
    ['blast','blood','thorns','counter','thorns'].forEach(function(source,i){
      assert_((x.build_stats[procs[i]]||0)<=(x.build_stats[source]||0));
    });
  }
  if(modes && x.type==='secret_code_discovered')modeKeys.push('discovery');
  exact_(x, ['schema_version','event_id','run_id','seq','type','game_version','started_at','occurred_at','duration_ms','active_ms','simulation_ms','hero_id','cleared','floor','state','enemy_id','location_id','hero','equipment','items','consumables','consumables_used','counters','enemies','finish_reason'].concat(v2?['random_event','effects']:[],modeKeys));
  assert_([1,2].indexOf(x.schema_version)>=0 && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(x.run_id));
  number_(x.seq, true, 300000);
  assert_(['run_started','run_checkpoint','boss_defeated','run_finished'].concat(v2?eventTypes_():[],modes?['secret_code_activated','secret_code_discovered']:[]).indexOf(x.type) >= 0);
  if(modes) validateMode_(x);
  if(v2) validateEventExtension_(x);
  assert_(x.event_id === x.run_id + ':' + x.type + ':' + (v2&&x.random_event?[x.random_event.instanceId,x.random_event.effectId||'',x.random_event.itemId||'',x.random_event.triggered?'triggered':''].join(':'):x.type === 'run_started' || x.type === 'run_finished' ? '' : x.cleared));
  assert_(c.versions.indexOf(x.game_version) >= 0 && c.heroes.indexOf(x.hero_id) >= 0 && c.states.indexOf(x.state) >= 0);
  ['started_at','occurred_at'].forEach(function(k) { assert_(typeof x[k] === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x[k]) && isFinite(Date.parse(x[k]))); });
  assert_(Date.parse(x.started_at) <= Date.parse(x.occurred_at) && Date.parse(x.occurred_at) <= now + 300000 && Date.parse(x.occurred_at) >= now - 7*86400000);
  ['duration_ms','active_ms','simulation_ms'].forEach(function(k) { number_(x[k], true, (k==='simulation_ms'?14:7)*86400000); });
  number_(x.cleared, true, 1000000); number_(x.floor, true, 1000001);
  assert_(x.seq <= (v2?Math.floor(x.cleared/10)*2+Math.floor(x.cleared/15)*10+15:Math.floor(x.cleared / 10) * 2 + 1));
  assert_(x.floor >= x.cleared && x.floor <= x.cleared + 1);
  assert_(x.enemy_id === null || c.enemies.indexOf(x.enemy_id) >= 0);
  assert_(x.location_id === null || c.locations.indexOf(x.location_id) >= 0);
  exact_(x.hero, c.heroFields);
  c.heroFields.forEach(function(k) { if (k === 'overhealToMaxHp') assert_(typeof x.hero[k] === 'boolean'); else number_(x.hero[k], false); });
  assert_(x.hero.hp <= x.hero.maxHp && x.hero.maxHp >= 1 && x.hero.speed > 0);
  assert_(Array.isArray(x.equipment) && JSON.stringify(x.equipment) === JSON.stringify(c.equipment[x.hero_id]));
  countMap_(x.items, c.items, 1000000);
  countMap_(x.consumables, ['sturdy-flask'], 2); countMap_(x.consumables_used, ['sturdy-flask'], 1000000);
  exact_(x.counters, c.counters); c.counters.forEach(function(k) { number_(x.counters[k], true); });
  assert_(x.counters.healing === x.counters.life_steal_healing + x.counters.reward_healing + x.counters.flask_healing + x.counters.boss_healing);
  assert_(x.counters.revives <= 1 && x.counters.rerolls <= (v2?(x.cheat_code_id==='spell5'?7:2)+3*(Math.floor(x.cleared/15)+1):2) && x.counters.hero_attacks <= x.counters.hero_hits && x.counters.enemy_attacks <= x.counters.enemy_hits && x.counters.boss_skips <= x.counters.floors_skipped);
  assert_(plain_(x.enemies) && Object.keys(x.enemies).length <= c.enemies.length);
  Object.keys(x.enemies).forEach(function(id) { assert_(c.enemies.indexOf(id) >= 0); var attempts = x.enemies[id].attempts;
    var fields = attempts === undefined ? c.enemyCounters : c.enemyCounters.concat(['attempts']);
    var star = x.enemies[id].last_star;
    if (star !== undefined) {
      fields = fields.concat(['last_star']);
      exact_(star, ['floor','bonus']);
      number_(star.floor,true); number_(star.bonus,true);
      assert_(v2 && star.floor > 0 && star.bonus <= 30 && star.bonus % 5 === 0);
    }
    exact_(x.enemies[id], fields);
    if (attempts !== undefined) {
      assert_(v2 && (['boss-vaitran','boss-vice-city-duo','boss-todd','boss-patch-keeper'].indexOf(id)>=0) && Array.isArray(attempts) && attempts.length >= 1 && attempts.length <= 2);
      attempts.forEach(function(a) {
        var keys = ['floor','duration_ms','attacks','triggers','delay_ms','hero_hp','boss_hp'];
        var duo = id === 'boss-vice-city-duo';
        if (duo) keys = ['floor','duration_ms','wanted','hero_hp','boss_hp'];
        var todd=id==='boss-todd', keeper=id==='boss-patch-keeper';
        var extra=[];
        if(todd || keeper){
          keys=['floor','duration_ms','hero_hp','boss_hp',todd?'thresholds':'patches'];
          extra=todd?['buffs','healed']:['active','patch_ms'];
        }
        exact_(a, keys.concat(['result','start'],extra));
        keys.forEach(function(k){ number_(a[k], k !== 'hero_hp' && k !== 'boss_hp'); });
        if(todd || keeper){
          assert_(['win','loss','skip','retreat'].indexOf(a.result)>=0 && a.floor===(todd?80:90));
          if(todd){
            assert_(Array.isArray(a.buffs) && a.buffs.length===a.thresholds && a.thresholds<=3);
            a.buffs.forEach(function(b,i){assert_(['damage','speed','defense','heal'].indexOf(b)>=0 && a.buffs.indexOf(b)===i);});
            number_(a.healed,true,240);
            assert_(a.buffs.indexOf('heal')>=0 || a.healed===0);
          } else {
            var phases=['speed','damage','healing'];
            exact_(a.patch_ms,phases);
            var tail=a.duration_ms-5000*a.patches;
            assert_(tail>=0 && tail<=5000 && a.active===(a.patches?phases[(a.patches-1)%3]:null));
            phases.forEach(function(p,i){
              number_(a.patch_ms[p],true);
              var cycles=Math.floor((Math.max(0,a.patches-1)+2-i)/3);
              assert_(a.patch_ms[p]===cycles*5000+(p===a.active?tail:0));
            });
          }
        } else if (duo) assert_(['win','loss','skip','retreat'].indexOf(a.result)>=0 && a.wanted <= 5 && a.duration_ms >= a.wanted * 4000);
        else assert_(['win','loss','skip'].indexOf(a.result)>=0 && a.triggers === Math.floor(a.attacks/3) && a.delay_ms === a.triggers*600);
        exact_(a.start,c.heroFields);
        c.heroFields.forEach(function(k){ if(k==='overhealToMaxHp') assert_(typeof a.start[k]==='boolean'); else number_(a.start[k],false); });
      });
    }
    c.enemyCounters.forEach(function(k) { number_(x.enemies[id][k], true); }); });
  if (x.type === 'run_started') assert_(x.seq === 0 && x.cleared === 0 && x.floor === 0 && x.state === 'ready' && x.enemy_id === null);
  if (x.type === 'run_checkpoint') assert_(x.cleared > 0 && x.cleared % 10 === 0 && x.state === 'reward' && x.floor === x.cleared);
  if (x.type === 'boss_defeated') assert_(x.floor === x.cleared && x.cleared > 0 && x.cleared % 10 === 0 && x.state === 'reward' && c.bosses.indexOf(x.enemy_id) >= 0);
  assert_(x.type === 'run_finished' ? c.reasons.indexOf(x.finish_reason) >= 0 : x.finish_reason === null);
}
function safeCell_(v) { return typeof v === 'string' && /^[\s\u0000-\u0020]*[=+@-]/.test(v) ? "'" + v : v; }
function eventRow_(x, received) {
  return [x.event_id,x.run_id,x.seq,x.type,received,x.occurred_at,x.started_at,x.game_version,x.hero_id,x.cleared,x.floor,x.duration_ms,x.active_ms,x.simulation_ms,x.state,x.finish_reason || '',x.enemy_id || '',x.location_id || ''].concat(TELEMETRY_CATALOG.counters.map(function(k) { return x.counters[k]; })).concat(['hero','equipment','items','consumables','consumables_used','enemies'].map(function(k) { return JSON.stringify(x[k]); })).concat([JSON.stringify(x)]);
}
function ensureSize_(sheet, rows, columns) {
  if (sheet.getMaxColumns() < columns) sheet.insertColumnsAfter(sheet.getMaxColumns(), columns-sheet.getMaxColumns());
  if (sheet.getMaxRows() < rows) sheet.insertRowsAfter(sheet.getMaxRows(), Math.max(100,rows-sheet.getMaxRows()));
}
function initSheet_(book, name, headers) {
  var sheet = book.getSheetByName(name) || book.insertSheet(name);
  ensureSize_(sheet, 2, headers.length);
  // Semantic versions such as 0.1.2 must not be parsed as dates by Sheets.
  var versionColumn = headers.indexOf('game_version') + 1;
  if (versionColumn) sheet.getRange(2,versionColumn,sheet.getMaxRows()-1,1).setNumberFormat('@');
  if (sheet.getLastRow() && JSON.stringify(sheet.getRange(1,1,1,headers.length).getValues()[0]) !== JSON.stringify(headers)) throw new Error('Unexpected columns: '+name);
  sheet.getRange(1,1,1,headers.length).setValues([headers]); sheet.setFrozenRows(1);
  return sheet;
}
function setupTelemetry() {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  if (!book) throw new Error('Open this script from the target spreadsheet.');
  PropertiesService.getScriptProperties().setProperty('SHEET_ID', book.getId());
  initSheet_(book,'Events',headers_()); initSheet_(book,'Runs',headers_());
  var summaryHeaders=['game_version','hero_id','runs','finished','incomplete','mean_cleared_finished','max_cleared_finished','damage_dealt_finished','damage_taken_finished','healing_finished'];
  initSheet_(book,'Summary',summaryHeaders); initSheet_(book,'CheatSummary',summaryHeaders);
  initSheet_(book,'CheatRuns',headers_());
  var catalog = initSheet_(book,'Catalog',['category','stable_id']);
  // Append new IDs without removing historical rows or duplicating setup runs.
  var existing = catalog.getLastRow() > 1 ? catalog.getRange(2,1,catalog.getLastRow()-1,2).getValues() : [];
  var known = {}; existing.forEach(function(row) { known[row[0]+':'+row[1]] = true; });
  var candidates = [], rows = [];
  ['heroes','items','enemies','locations'].forEach(function(group) { TELEMETRY_CATALOG[group].forEach(function(id) { candidates.push([group,id]); }); });
  Object.keys(TELEMETRY_CATALOG.equipment).forEach(function(hero) { TELEMETRY_CATALOG.equipment[hero].forEach(function(id) { candidates.push(['equipment:'+hero,id]); }); });
  candidates.forEach(function(row) { var key = row[0]+':'+row[1]; if (!known[key]) { known[key] = true; rows.push(row); } });
  if (rows.length) { var first = catalog.getLastRow()+1; ensureSize_(catalog,first+rows.length-1,2); catalog.getRange(first,1,rows.length,2).setValues(rows); }
  // Setup never silently enables an anonymous public endpoint.
  if (!PropertiesService.getScriptProperties().getProperty('COLLECTION_ENABLED')) PropertiesService.getScriptProperties().setProperty('COLLECTION_ENABLED','false');
}
function enableCollection() { PropertiesService.getScriptProperties().setProperty('COLLECTION_ENABLED','true'); }
function disableCollection() { PropertiesService.getScriptProperties().setProperty('COLLECTION_ENABLED','false'); }

// Runs is a derived projection, never a second source of truth. Rebuilding repairs interrupted work.
function refreshRuns() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) return;
  try {
    var book = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
    var events = book.getSheetByName('Events'), last = events.getLastRow(), latest = {};
    var data = last > 1 ? events.getRange(2,1,last-1,headers_().length).getValues() : [];
    data.forEach(function(row) { var id=row[1], seq=Number(row[2]); if (!latest[id] || seq > Number(latest[id][2])) latest[id]=row; });
    var rows = Object.keys(latest).map(function(id) { return latest[id]; });
    var normal=[], cheats=[];
    rows.forEach(function(row) {
      var x=JSON.parse(row[row.length-1]);
      (x.run_mode==='cheat'?cheats:normal).push(row);
    });
    projectRuns_(book,normal,'Runs','Summary');
    projectRuns_(book,cheats,'CheatRuns','CheatSummary');
  } finally { lock.releaseLock(); }
}
function projectRuns_(book, rows, runSheet, summarySheet) {
    var runs = book.getSheetByName(runSheet); if (runs.getLastRow()>1) runs.getRange(2,1,runs.getLastRow()-1,headers_().length).clearContent();
    if (rows.length) { ensureSize_(runs,rows.length+1,headers_().length); runs.getRange(2,1,rows.length,headers_().length).setValues(rows.map(function(row) { return row.map(safeCell_); })); }
    var groups = {};
    rows.forEach(function(row) {
      var x = JSON.parse(row[row.length-1]), key=x.game_version+':'+x.hero_id;
      var g=groups[key] || (groups[key]={version:x.game_version,hero:x.hero_id,n:0,finished:0,floors:0,max:0,dealt:0,taken:0,healing:0}); g.n++;
      if (x.type==='run_finished') { g.finished++; g.floors+=x.cleared; g.max=Math.max(g.max,x.cleared); g.dealt+=x.counters.damage_dealt; g.taken+=x.counters.damage_taken; g.healing+=x.counters.healing; }
    });
    var summary=book.getSheetByName(summarySheet); if(summary.getLastRow()>1)summary.getRange(2,1,summary.getLastRow()-1,10).clearContent();
    var summaryRows=Object.keys(groups).map(function(key){var g=groups[key];return[g.version,g.hero,g.n,g.finished,g.n-g.finished,g.finished?g.floors/g.finished:0,g.max,g.dealt,g.taken,g.healing];});
    if(summaryRows.length){ensureSize_(summary,summaryRows.length+1,10);summary.getRange(2,1,summaryRows.length,10).setValues(summaryRows.map(function(row){return row.map(safeCell_);}));}
}
function installHourlySummary() {
  if (!ScriptApp.getProjectTriggers().some(function(t){return t.getHandlerFunction()==='refreshRuns';})) ScriptApp.newTrigger('refreshRuns').timeBased().everyHours(1).create();
}

function eventTypes_(){return ['random_event_spawned','random_event_accepted','random_event_skipped','goblin_slot_finished','random_event_effect_applied','random_event_effect_expired'];}
function validateEventExtension_(x){
 var c=TELEMETRY_CATALOG, units=['instant','battles','floors','rewards','uses','run','condition'];
 assert_(Array.isArray(x.effects)&&x.effects.length<=c.effectIds.length);
 var ids={};x.effects.forEach(function(e){exact_(e,['id','instanceId','remaining','unit','spawnFloor','sloganId','source']);assert_(c.effectIds.indexOf(e.id)>=0&&!ids[e.id]);ids[e.id]=true;assert_(e.source==='goblin_slot_machine'&&/^goblin_slot_machine-\d+-\d+$/.test(e.instanceId)&&units.indexOf(e.unit)>=0&&c.sloganIds.indexOf(e.sloganId)>=0);number_(e.remaining,true,100);number_(e.spawnFloor,true,1000000);});
 var event=eventTypes_().indexOf(x.type)>=0;assert_(event?plain_(x.random_event):x.random_event===null);if(!event)return;
 var e=x.random_event;exact_(e,['eventId','instanceId','floor','sloganId','status','category','effectId','itemId','duration','before','after','triggered']);
 assert_(c.eventIds.indexOf(e.eventId)>=0&&e.instanceId.indexOf(e.eventId+'-')===0&&/^[a-z_]+-\d+-\d+$/.test(e.instanceId));number_(e.floor,true,1000000);assert_(e.floor>=10&&e.floor<=x.cleared);
 assert_(e.sloganId===null||c.sloganIds.indexOf(e.sloganId)>=0);assert_(['offered','spinning','result','skipped','completed'].indexOf(e.status)>=0);
 assert_(e.category===null||c.categoryIds.indexOf(e.category)>=0);assert_(e.effectId===null||e.effectId==='jackpot'||c.effectIds.indexOf(e.effectId)>=0);assert_(e.itemId===null||c.items.indexOf(e.itemId)>=0);assert_(typeof e.triggered==='boolean');
 if(e.duration!==null){exact_(e.duration,['unit','remaining']);assert_(units.indexOf(e.duration.unit)>=0);number_(e.duration.remaining,true,100);}
 ['before','after'].forEach(function(k){if(e[k]===null)return;exact_(e[k],c.heroFields);c.heroFields.forEach(function(f){if(f==='overhealToMaxHp')assert_(typeof e[k][f]==='boolean');else number_(e[k][f],false);});});
}
