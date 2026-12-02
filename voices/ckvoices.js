/* Cool Kids voices. Shared by every Cool Kids University app.
   Uses the free Kokoro voice model, running on the device. No computer (built in) voice is ever used.
   Usage: <script src="../voices/ckvoices.js"></script>
          CKVoices.speak("Hello!", {who:"chloe"});   // returns a promise that ends when speaking is done
          CKVoices.stop();
*/
(function(){
"use strict";
const base = (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");

// The Cool Kids voices: a Kokoro voice plus a pitch change (higher sounds younger).
const WHO = {
  narrator:{voice:"af_heart",   pitch:1.05},
  chloe:   {voice:"af_heart",   pitch:1.14},
  carter:  {voice:"am_michael", pitch:1.2},
  malik:   {voice:"am_puck",    pitch:1.32},
  nyla:    {voice:"af_sarah",   pitch:1.18},
  mia:     {voice:"af_bella",   pitch:1.28},
  albert:  {voice:"am_michael", pitch:1.42}
};

const store = {
  get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } },
  set(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }
};

/* one audio element, unlocked from a tap so phones allow later playback */
const el = new Audio(); el.preload = "auto";
let unlocked = false;
function unlock(){
  if(unlocked) return; unlocked = true;
  try{ el.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA="; el.play().catch(()=>{}); }catch(e){}
}

/* progress bar shown only the first time the voices download */
let bar = null;
function showBar(f){
  if(store.get("ck_voices_once")) return;
  if(!bar){
    bar = document.createElement("div");
    bar.setAttribute("role","status");
    bar.style.cssText = "position:fixed;left:12px;right:12px;bottom:14px;z-index:9999;background:#1F2440;color:#fff;border-radius:18px;padding:12px 16px;font:700 14px Montserrat,system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25);max-width:520px;margin:0 auto";
    bar.innerHTML = '<div class="ckv-t">Getting the Cool Kids voices ready. First time only.</div><div style="height:8px;background:rgba(255,255,255,.2);border-radius:8px;margin-top:8px;overflow:hidden"><div class="ckv-f" style="height:100%;width:0;background:#FFC914;border-radius:8px;transition:width .3s"></div></div>';
    document.body.appendChild(bar);
  }
  const pct = Math.round(f*100);
  bar.querySelector(".ckv-t").textContent = "Getting the Cool Kids voices ready. First time only. " + pct + "%";
  bar.querySelector(".ckv-f").style.width = pct + "%";
}
function hideBar(){ if(bar){ bar.remove(); bar = null; } }
function note(text){
  const n = document.createElement("div");
  n.setAttribute("role","status");
  n.style.cssText = "position:fixed;left:12px;right:12px;bottom:14px;z-index:9999;background:#1F2440;color:#fff;border-radius:18px;padding:12px 16px;font:700 14px Montserrat,system-ui,sans-serif;max-width:520px;margin:0 auto;text-align:center";
  n.textContent = text; document.body.appendChild(n);
  setTimeout(()=>n.remove(), 4000);
}

/* the voice model, running in a background worker */
let worker = null, state = "idle", jobId = 0;
const jobs = {}, waiters = [];
function load(){
  if(state === "ready") return Promise.resolve();
  if(state === "failed") return Promise.reject(new Error("failed"));
  const p = new Promise((ok, fail) => waiters.push({ok, fail}));
  if(state === "loading") return p;
  state = "loading";
  try{
    worker = new Worker(base + "voice-worker.js", {type:"module"});
    worker.onmessage = e => {
      const m = e.data;
      if(m.type === "progress") showBar(m.total ? m.loaded/m.total : 0);
      else if(m.type === "ready"){ state = "ready"; store.set("ck_voices_once","1"); hideBar(); waiters.splice(0).forEach(w=>w.ok()); }
      else if(m.type === "done"){ if(jobs[m.id]){ jobs[m.id].ok(new Blob([m.wav], {type:"audio/wav"})); delete jobs[m.id]; } }
      else if(m.type === "error"){
        if(m.stage === "load") failAll(m.message);
        else if(jobs[m.id]){ jobs[m.id].fail(new Error(m.message)); delete jobs[m.id]; }
      }
    };
    worker.onerror = () => failAll("worker");
    worker.postMessage({type:"load", device:"wasm", dtype:"q8"});
  }catch(e){ failAll(String(e)); }
  return p;
}
function failAll(msg){
  state = "failed"; hideBar();
  try{ worker && worker.terminate(); }catch(_){}
  waiters.splice(0).forEach(w=>w.fail(new Error(msg)));
}
function gen(text, v, speed){
  const id = ++jobId;
  return new Promise((ok, fail) => { jobs[id] = {ok, fail}; worker.postMessage({type:"gen", id, text, voice:v.voice, pitch:v.pitch, speed:speed||0.95}); });
}

/* speaking */
let token = 0;
const cache = new Map();
function split(t){ return (String(t).match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) || [t]).map(s=>s.trim()).filter(Boolean); }
function play(blob, my){
  return new Promise(res => {
    const url = URL.createObjectURL(blob);
    const fin = () => { el.onended = el.onerror = null; URL.revokeObjectURL(url); clearInterval(iv); res(); };
    el.onended = fin; el.onerror = fin;
    el.src = url; el.play().catch(fin);
    const iv = setInterval(()=>{ if(my !== token) { try{ el.pause(); }catch(e){} fin(); } }, 150);
  });
}
async function speak(text, opts){
  opts = opts || {};
  unlock();
  stop();
  const my = ++token;
  const v = WHO[opts.who] || (opts.voice ? {voice:opts.voice, pitch:opts.pitch||1} : WHO.narrator);
  if(state !== "ready"){
    opts.onWait && opts.onWait();
    try{ await load(); }catch(e){ if(my === token) note("The Cool Kids voices can't play on this device. Try Chrome or Safari on a newer phone or computer."); return; }
    if(my !== token) return;
  }
  const parts = split(text);
  const clips = parts.map(p => {
    const key = v.voice + v.pitch + (opts.speed||"") + "|" + p;
    if(cache.has(key)) return cache.get(key);
    const c = gen(p, v, opts.speed); cache.set(key, c);
    c.catch(()=>cache.delete(key));
    if(cache.size > 200) cache.delete(cache.keys().next().value);
    return c;
  });
  for(let i = 0; i < clips.length; i++){
    let blob; try{ blob = await clips[i]; }catch(e){ continue; }
    if(my !== token) return;
    if(i === 0) opts.onStart && opts.onStart();
    await play(blob, my);
    if(my !== token) return;
  }
  opts.onEnd && opts.onEnd();
}
function stop(){ token++; try{ el.pause(); }catch(e){} }
/* start downloading quietly if this device already has the voices saved */
function warm(){ if(store.get("ck_voices_once")) load().catch(()=>{}); }

window.CKVoices = {speak, stop, load, warm, unlock, who:Object.keys(WHO)};
if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", warm); else warm();
})();
