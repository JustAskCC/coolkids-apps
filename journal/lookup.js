/* Look it up: Facts (Simple English Wikipedia, easy reading) and Words (dictionaryapi.dev + Datamuse). Free, no keys, nothing saved. */
(function(){
"use strict";
const $ = id => document.getElementById(id);
const esc = s => String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const getJSON = url => fetch(url).then(r=>{ if(!r.ok) throw new Error(r.status); return r.json(); });
const L = {tab:"facts", wiki:"simple", q:"", seq:0};
const box = $("lookup"), out = $("luOut"), input = $("luQ");

function setTab(t){
  L.tab = t;
  box.querySelectorAll("[data-lutab]").forEach(b=>b.setAttribute("aria-pressed", b.dataset.lutab===t));
  $("luLevel").classList.toggle("hidden", t!=="facts");
  input.placeholder = t==="facts" ? "Search a topic, like Roman Empire or volcanoes" : "Type a word, like brave";
  $("luHelp").textContent = t==="facts" ? "Read about it here, then write what you learned in your own words." : "Find out what a word means and other words you can use instead.";
  out.innerHTML = ""; if(input.value.trim()) go(input.value);
}
$("luToggle").onclick = ()=>{
  const open = box.classList.toggle("hidden") === false;
  $("luToggle").setAttribute("aria-expanded", open);
  if(open) input.focus();
};
$("luClose").onclick = ()=>{ box.classList.add("hidden"); $("luToggle").setAttribute("aria-expanded","false"); };
$("luForm").onsubmit = e=>{ e.preventDefault(); go(input.value); };
box.addEventListener("click", e=>{
  const t = e.target.closest("[data-lutab]"); if(t){ setTab(t.dataset.lutab); return; }
  const w = e.target.closest("[data-wiki]"); if(w){ L.wiki = w.dataset.wiki; box.querySelectorAll("[data-wiki]").forEach(b=>b.setAttribute("aria-pressed", b===w)); if(L.q && L.tab==="facts") go(L.q); return; }
  const r = e.target.closest("[data-title]"); if(r){ openFact(r.dataset.title); return; }
  const s = e.target.closest("[data-q]"); if(s){ input.value = s.dataset.q; go(s.dataset.q); return; }
  const a = e.target.closest("[data-audio]"); if(a){ try{ new Audio(a.dataset.audio).play(); }catch(err){} return; }
  if(e.target.closest("#luBack")) go(L.q);
});
function go(raw){ const q = String(raw||"").trim(); if(!q) return; L.q = q; (L.tab==="facts" ? searchFacts : lookWord)(q); }
function msg(t){ out.innerHTML = '<p class="lu-msg">'+t+'</p>'; }

/* ---- facts ---- */
const wiki = () => "https://"+L.wiki+".wikipedia.org/w/api.php?format=json&formatversion=2&origin=*&";
function searchFacts(q){
  const my = ++L.seq; msg("Searching for "+esc(q)+"...");
  getJSON(wiki()+"action=query&list=search&srlimit=8&srprop=snippet&srsearch="+encodeURIComponent(q)).then(d=>{
    if(my!==L.seq) return;
    const list = (d.query&&d.query.search)||[], sug = d.query&&d.query.searchinfo&&d.query.searchinfo.suggestion;
    let h = sug ? '<p class="lu-msg">Did you mean <button class="lu-chip" data-q="'+esc(sug)+'">'+esc(sug)+'</button>?</p>' : "";
    if(!list.length) h += '<p class="lu-msg">Nothing found for <b>'+esc(q)+'</b>. '+(L.wiki==="simple"?"Try <b>More detail</b>, or other words.":"Try other words.")+'</p>';
    h += list.map(x=>{
      const snip = String(x.snippet||"").replace(/<[^>]+>/g,"").replace(/&quot;/g,'"').replace(/&amp;/g,"&").replace(/&#0?39;/g,"'");
      return '<button class="lu-res" data-title="'+esc(x.title)+'"><b>'+esc(x.title)+'</b><span>'+esc(snip)+'...</span></button>';
    }).join("");
    out.innerHTML = h;
  }).catch(()=>{ if(my===L.seq) msg("Could not reach the facts library. Check your internet and try again."); });
}
function openFact(title){
  const my = ++L.seq; msg("Opening "+esc(title)+"...");
  getJSON(wiki()+"action=query&prop=extracts&explaintext=1&exsectionformat=wiki&redirects=1&titles="+encodeURIComponent(title)).then(d=>{
    if(my!==L.seq) return;
    const pg = (d.query&&d.query.pages&&d.query.pages[0])||{}, name = pg.title||title;
    const stop = /^(See also|References|Other websites|External links|Notes|Further reading|Sources|Bibliography|Related pages|Gallery)$/i;
    let h = "", n = 0, cut = false;
    String(pg.extract||"").split(/\n+/).some(line=>{
      line = line.trim(); if(!line) return false;
      const m = line.match(/^=+\s*(.*?)\s*=+$/);
      if(m){ if(stop.test(m[1])) return true; h += '<h4>'+esc(m[1])+'</h4>'; return false; }
      h += '<p>'+esc(line)+'</p>'; if(++n >= 30){ cut = true; return true; } return false;
    });
    h = h.replace(/(<h4>[^<]*<\/h4>)+(?=<h4>|$)/g,"");
    const url = "https://"+L.wiki+".wikipedia.org/wiki/"+encodeURIComponent(name.replace(/ /g,"_"));
    out.innerHTML = '<button class="btn" id="luBack" type="button">← Back to results</button>'+
      '<article class="lu-art"><h3>'+esc(name)+'</h3>'+(h||"<p>No facts on this page yet.</p>")+
      (cut?'<p class="lu-msg">That is the first part of the page.</p>':'')+
      '<p class="lu-src">Where this came from: <a href="'+esc(url)+'" target="_blank" rel="noopener">Wikipedia, '+esc(name)+'</a></p></article>';
    out.scrollTop = 0;
  }).catch(()=>{ if(my===L.seq) msg("Could not open that page. Try again."); });
}

/* ---- words ---- */
function lookWord(q){
  const my = ++L.seq, word = q.split(/\s+/)[0]; msg("Looking up "+esc(word)+"...");
  const enc = encodeURIComponent(word);
  Promise.all([
    getJSON("https://api.dictionaryapi.dev/api/v2/entries/en/"+enc).catch(()=>null),
    getJSON("https://api.datamuse.com/words?rel_syn="+enc+"&max=16").catch(()=>[]),
    getJSON("https://api.datamuse.com/words?sp="+enc+"&max=1").catch(()=>[])
  ]).then(([def,syn,sp])=>{
    if(my!==L.seq) return;
    if(!def || !def.length){
      const s = sp&&sp[0]&&sp[0].word;
      msg("I could not find <b>"+esc(word)+"</b>."+(s && s.toLowerCase()!==word.toLowerCase() ? ' Did you mean <button class="lu-chip" data-q="'+esc(s)+'">'+esc(s)+'</button>?' : " Check the spelling and try again."));
      return;
    }
    let ph = "", audio = "", syns = (syn||[]).map(x=>x.word), h = "";
    def.forEach(x=>(x.phonetics||[]).forEach(p=>{ if(!ph&&p.text) ph = p.text; if(!audio&&p.audio) audio = p.audio; }));
    h += '<div class="lu-word"><h3>'+esc(def[0].word)+'</h3>'+(ph?'<span>'+esc(ph)+'</span>':'')+(audio?'<button class="btn" data-audio="'+esc(audio)+'" type="button">🔊 Hear it</button>':'')+'</div>';
    def.forEach(x=>(x.meanings||[]).forEach(m=>{
      h += '<p class="lu-pos">'+esc(m.partOfSpeech)+'</p><ol class="lu-defs">'+(m.definitions||[]).slice(0,3).map(dd=>'<li>'+esc(dd.definition)+(dd.example?'<i>"'+esc(dd.example)+'"</i>':'')+'</li>').join("")+'</ol>';
      (m.synonyms||[]).forEach(s=>syns.push(s));
    }));
    syns = syns.filter((w,i,a)=>a.indexOf(w)===i && w.toLowerCase()!==def[0].word.toLowerCase()).slice(0,16);
    if(syns.length) h += '<p class="lu-pos">Other words you can use</p><div class="lu-chips">'+syns.map(w=>'<button class="lu-chip" data-q="'+esc(w)+'">'+esc(w)+'</button>').join("")+'</div>';
    out.innerHTML = h;
  });
}
setTab("facts");
})();
