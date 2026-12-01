/* Cool Kids University Journal: Writing Coach.
   Looks at the child's writing right on the device (nothing is sent anywhere)
   and gives a few things they did well and a few things to try next. */
(function(){
"use strict";
const $ = id => document.getElementById(id);
const esc = s => String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

const SWAPS = {
  very:["extremely","super","so"], really:["truly","seriously"], good:["great","awesome","helpful","delicious","kind"],
  bad:["awful","terrible","rough","frustrating"], nice:["kind","friendly","pleasant","thoughtful"], said:["shouted","whispered","explained","asked","replied"],
  fun:["exciting","hilarious","a blast","thrilling"], big:["huge","giant","enormous","massive"], small:["tiny","little","miniature"],
  happy:["thrilled","excited","proud","cheerful"], sad:["upset","heartbroken","disappointed","gloomy"], mad:["furious","annoyed","frustrated"],
  stuff:["things like ... (name them!)"], things:["name the exact things"], got:["received","earned","grabbed","became"], went:["walked","ran","rushed","traveled"],
  cool:["amazing","awesome","incredible"], like:["such as (for examples)"], awesome:["incredible","fantastic","outstanding"]
};
const MISSPELL = {alot:"a lot",becuase:"because",beacuse:"because",becase:"because",cuz:"because",definately:"definitely",untill:"until",wich:"which",thier:"their",recieve:"receive",beleive:"believe",freind:"friend",freinds:"friends",ur:"your",u:"you",gonna:"going to",wanna:"want to",gotta:"got to",dont:"don't",cant:"can't",wont:"won't",im:"I'm",didnt:"didn't",doesnt:"doesn't",isnt:"isn't",wasnt:"wasn't",couldnt:"couldn't",wouldnt:"wouldn't",shouldnt:"shouldn't",thats:"that's",whats:"what's",lets:"let's (if you mean let us)",ive:"I've",youre:"you're",theyre:"they're",suprise:"surprise",suprised:"surprised",tommorow:"tomorrow",tomorow:"tomorrow",realy:"really",finaly:"finally",beautifull:"beautiful",favrite:"favorite",favorit:"favorite",togather:"together",diffrent:"different",probly:"probably",wierd:"weird",scince:"science",libary:"library",becomeing:"becoming",writting:"writing",begining:"beginning",goverment:"government",enviroment:"environment",nieghbor:"neighbor",neice:"niece",peice:"piece",truely:"truly"};
const TRANSITIONS = /\b(first|second|third|next|then|after that|also|because|however|for example|for instance|finally|in conclusion|another|on the other hand|as a result|meanwhile|suddenly|later|since|although|so that)\b/i;
const SENSES = /\b(smell|smelled|taste|tasted|sound|sounded|heard|loud|quiet|soft|rough|smooth|warm|cold|bright|shiny|sweet|sour|crunchy|sparkl\w*|glow\w*|whisper\w*|buzz\w*)\b/i;
const STOP = new Set("the a an and or but so to of in on at for with is was are were be been it its it's this that these those i me my we our you your he she they them his her their there here as by from up out about into over just then than if not no do did does have has had can could would should will what when where who why how all some one also very really".split(" "));

function splitSentences(t){ return (t.replace(/\n+/g," ").match(/[^.!?]+[.!?]*/g)||[]).map(s=>s.trim()).filter(s=>/[A-Za-z]/.test(s)); }
function short(s,n){ const w=s.split(/\s+/); return w.length>n ? w.slice(0,n).join(" ")+"..." : s; }

window.coachFeedback = function(text, opts){
  opts = opts || {};
  const t = String(text||"").trim(), glows = [], grows = [];
  const wordsArr = t.toLowerCase().match(/[a-z']+/g) || [], wc = wordsArr.length;
  const sents = splitSentences(t), paras = t.split(/\n\s*\n|\n/).filter(p=>p.trim().split(/\s+/).length>=8).length;
  const young = opts.grade === 0;

  // goal
  if (opts.goalWords && wc < opts.goalWords) grows.push({h:"Add a little more", p:"You have "+wc+" words, and your goal is "+opts.goalWords+". Try adding an example, a feeling, or what happened next."});
  else if (opts.goalWords && wc >= opts.goalWords) glows.push({h:"You reached your goal", p:wc+" words! You kept going until you had something to say."});
  if (opts.goalSentences && sents.length < opts.goalSentences) grows.push({h:"Add another sentence", p:"You have "+sents.length+" sentence"+(sents.length===1?"":"s")+". Your goal is "+opts.goalSentences+". What else can you tell your reader?"});
  if (opts.goalParas && paras < opts.goalParas && wc > 60) grows.push({h:"Break it into paragraphs", p:"Your goal is "+opts.goalParas+" paragraphs. Start a new paragraph when you switch to a new idea, a new time, or a new place. Press Enter twice to make a paragraph."});
  else if (opts.goalParas && paras >= opts.goalParas) glows.push({h:"Organized paragraphs", p:"You split your ideas into "+paras+" paragraphs. That makes it easy to read."});

  // capitals and punctuation
  const lowerI = (t.match(/(^|[\s"(])i(?=[\s,.!?']|$)/g)||[]).length;
  if (lowerI) grows.push({h:"Make I a capital", p:"When you write about yourself, I is always a capital letter. I found "+lowerI+" small i"+(lowerI>1?"'s":"")+" to fix."});
  const lowStart = sents.filter(s=>/^["'(]?[a-z]/.test(s));
  if (lowStart.length) grows.push({h:"Start sentences with a capital", p:"This sentence starts with a small letter: “"+esc(short(lowStart[0],8))+"”"});
  if (t && !/[.!?]["')]?$/.test(t)) grows.push({h:"End with punctuation", p:"Your last sentence needs a period, question mark, or exclamation point."});
  if (!young) {
    const long = sents.find(s=>s.split(/\s+/).length>35);
    if (long) grows.push({h:"Split a long sentence", p:"This sentence is really long, so it may be a run on: “"+esc(short(long,10))+"” Try breaking it into two sentences where you hear a pause."});
    const ands = (t.match(/\band then\b|\band\b/gi)||[]).length;
    if (ands > Math.max(6, wc/12) && !long) grows.push({h:"Too many ands", p:"You used “and” "+ands+" times. Try ending a sentence with a period instead of adding another and."});
  }

  // spelling
  const miss = []; wordsArr.forEach(w=>{ const fix = MISSPELL[w.replace(/'/g,"")]; if (fix && w.indexOf("'")<0 && miss.indexOf(w)<0) miss.push(w); });
  if (miss.length) grows.push({h:"Check your spelling", p:miss.slice(0,4).map(w=>"“"+esc(w)+"” → “"+esc(MISSPELL[w])+"”").join(", ")+". Red squiggly lines can help you find more."});

  // sentence starters
  const starts = {}; sents.forEach(s=>{ const f = (s.match(/^["'(]*([A-Za-z']+)/)||[])[1]; if (f){ const k=f.toLowerCase(); starts[k]=(starts[k]||0)+1; } });
  const rep = Object.keys(starts).filter(k=>starts[k]>=3 && sents.length>=4).sort((a,b)=>starts[b]-starts[a])[0];
  if (rep) grows.push({h:"Mix up how sentences start", p:starts[rep]+" sentences start with “"+esc(rep.charAt(0).toUpperCase()+rep.slice(1))+".” Try starting one with a time (After school,), a feeling (Excited,), or a place (At the park,)."});
  else if (sents.length >= 4) glows.push({h:"Nice sentence variety", p:"Your sentences start in different ways, which keeps your reader interested."});

  // word choice
  const counts = {}; wordsArr.forEach(w=>{ counts[w]=(counts[w]||0)+1; });
  const weak = Object.keys(SWAPS).filter(w=>counts[w]>=(w==="like"?3:2)).sort((a,b)=>counts[b]-counts[a])[0] || Object.keys(SWAPS).find(w=>counts[w]===1 && ["very","good","nice","stuff","things"].includes(w));
  if (weak) grows.push({h:"Try a stronger word", p:"You used “"+esc(weak)+"”"+(counts[weak]>1?" "+counts[weak]+" times":"")+". You could try: "+SWAPS[weak].map(esc).join(", ")+"."});
  const reps = Object.keys(counts).filter(w=>!STOP.has(w) && !SWAPS[w] && w.length>3 && counts[w]>=4 && counts[w] > wc/25).sort((a,b)=>counts[b]-counts[a]);
  if (reps.length && !weak) grows.push({h:"Repeated word", p:"“"+esc(reps[0])+"” shows up "+counts[reps[0]]+" times. Could you use a different word or a pronoun once or twice?"});

  // strengths
  if (/["“][^"”]{3,}["”]/.test(t)) glows.push({h:"You used dialogue", p:"Putting people's words in quotation marks makes your writing come alive."});
  if (/\b(because|for example|for instance|so that|since)\b/i.test(t)) glows.push({h:"You explained your thinking", p:"Words like because and for example show your reader why, not just what."});
  if (SENSES.test(t)) glows.push({h:"Great details", p:"You used sense words that help your reader see, hear, or feel what you wrote about."});
  if (TRANSITIONS.test(t) && wc > 50) glows.push({h:"Smooth transitions", p:"Words like first, then, and finally connect your ideas like a bridge."});
  else if (!young && wc > 60) grows.push({h:"Connect your ideas", p:"Try a transition word to link your ideas: First, Next, Also, For example, However, or Finally."});
  if (/\?/.test(t)) glows.push({h:"You asked a question", p:"Questions pull your reader in and make them think."});
  if (sents.length && !glows.length) glows.push({h:"You wrote today", p:"Every writer starts by putting words on the page, and you did that."});

  if (!grows.length && wc) {
    const ideas = [
      {h:"Next level: a simile", p:"Compare something using like or as. For example: The hallway was as quiet as a library at midnight."},
      {h:"Next level: a strong ending", p:"End with a sentence that makes your reader think, smile, or feel something."},
      {h:"Next level: show, don't tell", p:"Instead of writing I was nervous, show it: My hands were shaking and my stomach flipped."}
    ];
    grows.push(ideas[wc % ideas.length]);
  }
  return {glows:glows.slice(0,3), grows:grows.slice(0,3), words:wc};
};
})();
