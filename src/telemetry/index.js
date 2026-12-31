import {EFFECT_BY_ID} from '../random-events/config.js';
import { COUNTERS, ENEMY_COUNTERS, HERO_FIELDS, FINISH_REASONS, telemetryCatalog } from './catalog.js';
import { EventQueue, ACTIVE_KEY, CONSENT_KEY, readStored, saveStored, removeStored } from './queue.js';

const zero = keys => Object.fromEntries(keys.map(k => [k, 0]));
const rounded = value => Math.round(value * 1000000) / 1000000;
export function uuid(crypto = globalThis.crypto) {
  if (crypto?.randomUUID) return crypto.randomUUID();
  const bytes = new Uint8Array(16); crypto.getRandomValues(bytes);
  bytes[6] = bytes[6] & 15 | 64; bytes[8] = bytes[8] & 63 | 128;
  const hex = [...bytes].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}
export function productionTelemetryAllowed({production, endpoint, location}) {
  try {
    const page = new URL(location.href), target = new URL(endpoint);
    return production === true && page.origin === 'https://stalkerpeshkov.github.io' && page.pathname.startsWith('/magodurov-tower/') && !page.searchParams.has('seed') && !page.searchParams.has('telemetry_test') && !page.searchParams.has('no_telemetry') && target.origin === 'https://script.google.com' && /^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(target.pathname) && !target.search && !target.hash;
  } catch { return false; }
}

export function createTelemetry({version, enabled = false, endpoint = '', storage, fetcher = globalThis.fetch?.bind(globalThis), now = Date.now, makeId = uuid, schedule, cancel} = {}) {
  let preference = readStored(storage, CONSENT_KEY, 'pending');
  if (!['enabled','disabled'].includes(preference)) preference = 'pending';
  const schemaVersion=['0.2.0','0.2.1','0.3.0','0.3.1','0.4.0','0.4.5','0.4.6','0.4.7','0.5.0','0.5.1','0.5.2','0.6.0','0.7.0','0.7.1','0.8.0','0.9.0'].includes(version)?2:1;
  const supportsBuilds = ['0.7.0','0.7.1','0.8.0','0.9.0'].includes(version);
  const supportsCodes = ['0.5.0','0.5.1','0.5.2','0.6.0','0.7.0','0.7.1','0.8.0','0.9.0'].includes(version);
  let activation = null;
  const validSpell = code => typeof code?.id === 'string' && Number.isInteger(code.rank) &&
    telemetryCatalog.spellRanks[code.id] === code.rank;
  const validSource = source => ['entered','found'].includes(source);
  let session = null, lastSave = 0;
  const allowed = () => enabled && preference === 'enabled';
  const queue = new EventQueue({storage, endpoint, fetcher, now, schedule, cancel, allowed});
  if (!allowed()) queue.clear();
  const safe = fn => (...args) => { try { return fn(...args); } catch { return undefined; } };
  function snapshot(run) {
    const hero=run.combatHero??run.hero;
    return {
      ...session.mode,
      ...(supportsBuilds?{build_stats:{...session.buildStats}}:{}),
      schema_version:schemaVersion, run_id:session.id, game_version:version,
      started_at:new Date(session.started).toISOString(), occurred_at:new Date(now()).toISOString(),
      duration_ms:Math.max(0, Math.round(now() - session.started)), active_ms:Math.round(session.active), simulation_ms:Math.round(session.simulation),
      hero_id:run.heroId, cleared:run.cleared, floor:run.floor ?? 0, state:run.state,
      enemy_id:run.enemyId ?? null, location_id:run.location?.texture ?? null,
      ...(schemaVersion===2?{random_event:null,effects:run.effects.snapshot()}:{}),
      hero:Object.fromEntries(HERO_FIELDS.map(key => [key, typeof hero[key] === 'boolean' ? hero[key] : rounded(hero[key] ?? 0)])),
      equipment:[...telemetryCatalog.equipment[run.heroId]],
      items:run.items.reduce((map,id) => { map[id] = (map[id] ?? 0) + 1; return map; }, {}),
      consumables:{...run.consumables}, consumables_used:{...run.consumablesUsed},
      counters:{...session.counters}, enemies:JSON.parse(JSON.stringify(session.enemies)), finish_reason:null,
    };
  }
  function send(type, run, reason = null, randomEvent = null, discovery = null) {
    if (!session?.tracked || session.finished || !allowed()) return;
    const key = `${type}:${randomEvent ? [randomEvent.instanceId,randomEvent.effectId??'',randomEvent.itemId??'',randomEvent.triggered?'triggered':''].join(':') : type === 'run_started' || type === 'run_finished' ? '' : run.cleared}`;
    if (session.sent.has(key)) return;
    session.sent.add(key);
    const event = {...snapshot(run), seq:session.seq++, type, finish_reason:reason};
    if(schemaVersion===2)event.random_event=randomEvent;
    if (discovery) event.discovery = discovery;
    event.event_id = `${event.run_id}:${key}`;
    queue.add(event); saveActive(run);
    return event;
  }
  function saveActive(run) {
    if (!session?.tracked || session.finished || !allowed()) return;
    saveStored(storage, ACTIVE_KEY, {...snapshot(run), seq:session.seq}); lastSave = now();
  }
  function finish(run, reason) {
    if (!session || session.finished || !FINISH_REASONS.includes(reason)) return;
    if (session.tracked && allowed()) {
      send('run_finished', run, reason);
    }
    session.finished = true; removeStored(storage, ACTIVE_KEY);
  }
  function recover() {
    const previous = readStored(storage, ACTIVE_KEY, null); removeStored(storage, ACTIVE_KEY);
    if (!allowed() || !previous || ![1,2].includes(previous.schema_version) || typeof previous.run_id !== 'string' || !Number.isInteger(previous.seq) || !previous.hero_id || now() - Date.parse(previous.started_at) > 7 * 86400000) return;
    // Last durable snapshot, not invented play time. No finish on background/pagehide.
    queue.add({...previous, event_id:`${previous.run_id}:run_finished:`, type:'run_finished', finish_reason:'abandoned'});
  }
  recover(); queue.wake();
  return {
    queue,
    get preference() { return preference; },
    get configured() { return enabled; },
    setPreference:safe(value => {
      if (!['enabled','disabled'].includes(value)) return;
      preference = value; saveStored(storage, CONSENT_KEY, value);
      if (value === 'disabled') { activation = null; queue.clear(); removeStored(storage, ACTIVE_KEY); if (session) session.tracked = false; }
      else queue.wake(); // Enabling starts collection with the next full run.
    }),
    activateCode:safe((code, source) => {
      activation = supportsCodes && allowed() && validSpell(code) && validSource(source)
        ? {id:code.id, source} : null;
    }),
    begin:safe(run => {
      session = {buildStats:{},id:makeId(), started:now(), active:0, simulation:0, seq:0, counters:zero(COUNTERS), enemies:{}, sent:new Set(), tracked:allowed() && !run.trial, finished:false};
      const pending = activation;
      activation = null;
      if (supportsCodes && session.tracked) {
        const cheat = run.mode === 'cheat', magic = cheat ? run.magic : null;
        if (cheat ? !validSpell(magic) || !validSource(magic.source) : run.magic || (run.mode && run.mode !== 'normal')) {
          session.tracked = false;
          return;
        }
        session.mode = {
          run_mode:cheat ? 'cheat' : 'normal', cheat_code_active:cheat,
          cheat_code_id:magic?.id ?? null, cheat_code_rarity:magic?.rank ?? null,
          cheat_code_source:magic?.source ?? null,
        };
      }
      send('run_started', run);
      // Attribute only confirmed, consumed activations, never input attempts.
      if (pending && pending.id === session.mode?.cheat_code_id && pending.source === session.mode.cheat_code_source)
        send('secret_code_activated', run);
      return session.id;
    }),
    frame:safe((run, realSeconds, simulatedSeconds) => {
      if (!session?.tracked || session.finished || !allowed()) return;
      session.active += Math.max(0, realSeconds) * 1000;
      session.simulation += Math.max(0, simulatedSeconds) * 1000;
      if (now() - lastSave >= 10000) saveActive(run);
    }),
    observe:safe((type, detail, run) => {
      if (!session?.tracked || session.finished || !allowed()) return;
      if(schemaVersion===2&&['random_event_spawned','random_event_accepted','random_event_skipped','goblin_slot_finished','random_event_effect_applied','random_event_effect_expired'].includes(type)){
        const hero=value=>value?Object.fromEntries(HERO_FIELDS.map(k=>[k,typeof value[k]==='boolean'?value[k]:rounded(value[k]??0)])):null;
        const data={eventId:detail.eventId,instanceId:detail.instanceId,floor:detail.floor,sloganId:detail.sloganId??null,status:detail.status,category:detail.category??null,effectId:detail.effectId??null,itemId:detail.itemId??null,duration:detail.duration??(EFFECT_BY_ID[detail.effectId]?{unit:EFFECT_BY_ID[detail.effectId].duration.unit,remaining:EFFECT_BY_ID[detail.effectId].duration.amount}:null),before:hero(detail.before),after:hero(detail.after),triggered:!!detail.triggered};
        send(type,run,null,data);return;
      }
      if (type === 'secret_code_discovered' && session.mode?.run_mode === 'normal') {
        const d = run.discovery;
        if (validSpell(d) && d.floor <= run.cleared && d.floor > 0 && d.floor % 50 === 0 &&
            typeof d.fresh === 'boolean' && session.sent.has('boss_defeated:' + d.floor))
          send(type,run,null,null,{id:d.id,rank:d.rank,fresh:d.fresh,floor:d.floor});
        return;
      }
      const c = session.counters;
      const enemy = () => session.enemies[run.enemyId] ??= zero(ENEMY_COUNTERS);
      if (type === 'star_result' && schemaVersion === 2) {
        enemy().last_star = {floor:run.floor, bonus:detail.bonus};
      }
      if ((type === 'modifier_result' || type === 'console_result' || type === 'wanted_result') && schemaVersion === 2) {
        const start = Object.fromEntries(HERO_FIELDS.map(k => [k, typeof detail.start[k] === 'boolean' ? detail.start[k] : rounded(detail.start[k] ?? 0)]));
        (enemy().attempts ??= []).push({...detail, start, floor:run.floor});
      }
      if (type === 'floor_started') enemy().encounters++;
      if (type === 'hit') {
        const hero = detail.from === 'hero', side = hero ? 'hero' : 'enemy';
        if (hero && detail.status && supportsBuilds) {
          const totals=session.buildStats;
          const add=(key,n)=>{totals[key]=(totals[key]??0)+n;};
          add(detail.status,detail.damage);
          if(detail.slowed)add('slow_procs',1);
          for(const id of detail.synergies??[])add(id+'_procs',1);
          if(detail.status==='blast')add('blast_procs',1);
        }
        if (!detail.status) { c[`${side}_hits`]++; enemy()[`${side}_hits`]++; }
        if (detail.comboIndex === 1 && !detail.reflected) c[`${side}_attacks`]++;
        c[hero ? 'damage_dealt' : 'damage_taken'] += detail.damage;
        enemy()[hero ? 'damage_taken' : 'damage_dealt'] += detail.damage;
        c.shield_absorbed += detail.absorbed;
        if (detail.dodged || detail.masked) c[hero ? 'enemy_dodges' : 'hero_dodges']++;
      }
      if (type === 'healing') {
        c.healing += detail.amount; c[`${detail.source}_healing`] += detail.amount;
        c.max_hp_growth += detail.growth ?? 0;
      }
      if (type === 'revived') { c.revives++; c.revive_healing += detail.amount; enemy().encounters++; }
      if (type === 'rerolled') c.rerolls++;
      if (type === 'floor_cleared') {
        if (detail.skipped) { c.floors_skipped++; enemy().skipped++; if (run.isBoss) c.boss_skips++; }
        else { enemy().defeated++; if (run.isBoss) send('boss_defeated', run); }
        if (run.cleared % 10 === 0) send('run_checkpoint', run);
      }
      if (type === 'defeat') finish(run, detail.reason);
    }),
    finish:safe(finish),
    save:safe(saveActive),
    flush:safe(() => queue.wake()),
  };
}
