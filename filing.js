// Files a note such as  Ex 3:2 “Angels”  (or  Ex 3:2 > Angels) into the topic lists, 45 minutes after
// the note was last changed, or when the day's last reading is ticked (after that, at once on Done). While a day's readings are not all ticked it
// files without saying anything, and keeps any question until they are. A topic that does not exist is asked about. A reference followed by
// “Question” or “?” goes into the list called Questions, with whatever is typed after it. (page_build.py writes the
// site's filing.js, putting in the Lists page's own way of reading references.)
(()=>{
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// ---- references: the books in Bible order, each with the short forms people use
const BOOKS=`Genesis=gen ge gn|Exodus=exod exo ex|Leviticus=lev lv|Numbers=num nu nm|Deuteronomy=deut deu dt|Joshua=josh jos|Judges=judg jdg jgs|Ruth=rth ru|1 Samuel=1sam 1sm 1sa|2 Samuel=2sam 2sm 2sa|1 Kings=1kgs 1ki 1kin|2 Kings=2kgs 2ki 2kin|1 Chronicles=1chron 1chr 1ch|2 Chronicles=2chron 2chr 2ch|Ezra=ezr|Nehemiah=neh|Esther=esth est|Job=jb|Psalms=psalm ps pss psa|Proverbs=prov pro prv pr|Ecclesiastes=eccl eccles ecc qoh|Song of Songs=songofsolomon song sos canticles cant|Isaiah=isa is|Jeremiah=jer|Lamentations=lam|Ezekiel=ezek eze ezk|Daniel=dan dn|Hosea=hos|Joel=jl|Amos=am|Obadiah=obad ob|Jonah=jon jnh|Micah=mic|Nahum=nah na|Habakkuk=hab|Zephaniah=zeph zep|Haggai=hag hg|Zechariah=zech zec|Malachi=mal|Matthew=matt mat mt|Mark=mrk mk mar|Luke=luk lk|John=joh jn jhn|Acts=act ac|Romans=rom ro rm|1 Corinthians=1cor 1co|2 Corinthians=2cor 2co|Galatians=gal ga|Ephesians=eph|Philippians=phil php|Colossians=col|1 Thessalonians=1thess 1thes 1th|2 Thessalonians=2thess 2thes 2th|1 Timothy=1tim 1ti|2 Timothy=2tim 2ti|Titus=tit|Philemon=phlm phm philem|Hebrews=heb|James=jas jam jm|1 Peter=1pet 1pe 1pt|2 Peter=2pet 2pe 2pt|1 John=1jn 1jo 1joh|2 John=2jn 2jo 2joh|3 John=3jn 3jo 3joh|Jude=jud jd|Revelation=rev rv apocalypse revelations`
  .split('|').map(x=>x.split('='));
const squash=s=>s.toLowerCase().replace(/[.\s]/g,'');
// the books of the Apocrypha (numbered 66 on, so the other books keep their numbers)
const APOC=true;          // the search and topic pages have no text for them, and turn this off
BOOKS.push(...[['Tobit','tob tb'],['Judith','jdt jth jdth'],['Additions to Esther',''],['Wisdom of Solomon','wisdom wisd wis'],
  ['Sirach','sir sira ecclesiasticus ecclus wisdomofbensira'],['Baruch','bar'],['1 Maccabees','1macc 1mac 1mc 1ma'],['2 Maccabees','2macc 2mac 2mc 2ma']]);
// where each one stands among the other books in a Catholic Bible
const AFTER={66:15.1,67:15.2,68:16.1,72:16.2,73:16.3,69:21.1,70:21.2,71:24.1};
const rank=book=>AFTER[book]??book;
const alias=new Map(), full=new Set();
BOOKS.forEach(([name,short],i)=>{ full.add(squash(name)); for(const a of [name,...short.split(' ')]) alias.set(squash(a),i); });
['psalm','songofsolomon'].forEach(a=>full.add(a));
const ONE_CHAPTER=new Set([30,56,62,63,64]);
// short forms that are also ordinary words: in the middle of a sentence they need a verse number
const WORDS=new Set('is am ac ex ob mar act sos na pr ru sir bar wisdom susanna bel'.split(' '));
// parts of a longer book that have names of their own: the book and chapter each one is
const PARTS={susanna:[26,13],belandthedragon:[26,14],bel:[26,14],letterofjeremiah:[71,6],epistleofjeremiah:[71,6]};
// a reference with its book named: "1 Cor 13:4-7", "Gen 3", "Jer 4:23ff."
const REF=/(?<![\p{L}\d])((?:[123]\s?|(?:III|II|I|First|Second|Third|1st|2nd|3rd)\s)?(?:Letter of Jeremiah|Epistle of Jeremiah|Bel and the Dragon|Song of (?:Songs|Solomon)|Wisdom of (?:Solomon|Ben Sira)|\p{L}+))\.?\s?(\d{1,3}|[A-F](?=[:.]\d))(?:[:.](\d{1,3})[a-c]?)?(ff?(?!\p{L})\.?)?(?:[-–—](\d{1,3})(?:[:.](\d{1,3}))?[a-c]?)?(?![\p{L}\d])/giu;
// more from the same book, straight after one: "; 22:11", ", 9"
const MORE=/(\s*[;,]\s*|\s+(?:and|&)\s+)(\d{1,3})(?:[:.](\d{1,3})[a-c]?)?(ff?(?!\p{L})\.?)?(?:[-–—](\d{1,3})(?:[:.](\d{1,3}))?[a-c]?)?(?![\p{L}\d])/uy;
const ORDINAL={i:'1',ii:'2',iii:'3',first:'1',second:'2',third:'3','1st':'1','2nd':'2','3rd':'3'};
function place(book,ch,v,ff,c2,v2){
  if(ONE_CHAPTER.has(book)&&!v){ v=ch; ch=1; if(c2&&!v2){ v2=c2; c2=1; } }
  else if(v&&c2&&!v2){ v2=c2; c2=ch; }
  // "ff" means from here on, to the end of the chapter
  return {book,ch,v,c2:c2||ch,v2:v2||(ff||(c2&&c2!==ch)?0:v),ff:ff?1:0};
}
function read(m){
  const name=squash(m[1].replace(/^(III|II|I|First|Second|Third|1st|2nd|3rd)\s/i,x=>ORDINAL[x.trim().toLowerCase()]));
  const part=Object.hasOwn(PARTS,name)?PARTS[name]:null;
  if(part){
    if(!APOC) return null;
    // "Susanna 5" and "Susanna 1:5" are both verse 5
    const [a,b,c,d]=[m[2],m[3],m[5],m[6]].map(x=>x?+x:0);
    return {...place(part[0],part[1],b||a,m[4],0,d||c),name};
  }
  let book=alias.get(name); if(book===undefined) return null;
  let [ch,v,c2,v2]=[m[2],m[3],m[5],m[6]].map(x=>x?+x:0);
  if(Number.isNaN(ch)){ if(book!==16) return null; book=68; ch=m[2].toUpperCase().charCodeAt(0)-64; }
  if(book>65&&!APOC) return null;
  return {...place(book,ch,v,m[4],c2,v2),name};
}
// the book named at exactly this spot, if any
function namedAt(text,at){
  REF.lastIndex=at; const m=REF.exec(text);
  return m&&m.index===at&&read(m);
}
// every reference in a piece of running text
function refsIn(text){
  const found=[]; let from=0, m;
  for(;;){
    REF.lastIndex=from; if(!(m=REF.exec(text))) break;
    const r=read(m);
    const capital=/^[^\p{L}]*\p{Lu}/u.test(m[1].replace(/^(?:1st|2nd|3rd)\s/i,''));
    const sure=r&&(m.index===0||(capital&&(m[3]||full.has(r.name)||!WORDS.has(r.name))));
    if(!sure){ from=m.index+1; continue; }
    found.push({...r,at:m.index,len:m[0].length});
    let last=r, end=m.index+m[0].length;
    for(;;){
      MORE.lastIndex=end; const n=MORE.exec(text); if(!n) break;
      const at=n.index+n[1].length, stop=n.index+n[0].length;
      if(namedAt(text,at)) break;          // "; 1 Cor" starts another book
      let [a,b,c2,v2]=[n[2],n[3],n[5],n[6]].map(x=>x?+x:0);
      if(!b){
        // a number alone: a verse after a comma, a chapter after a chapter; anything else is unsure
        if(/and|&/.test(n[1])||!/^\s*(?:$|[;,.)\]?!:"”’\-–—(\[]|and\b|&)/.test(text.slice(stop))) break;
        if(ONE_CHAPTER.has(last.book)){ b=a; a=1; }
        else if(last.v){ if(n[1].includes(';')) break; b=a; a=last.c2; }
      }
      last=place(last.book,a,b,n[4],c2,v2);
      found.push({...last,at,len:stop-at});
      end=stop;
    }
    from=end;
  }
  return found;
}
// the reference an entry begins with, after any bullet or number
function leading(text){
  const t=text.replace(/^[\s•·◦▪*\-–—\[("“]+/,'');
  for(const s of [t,t.replace(/^\d{1,3}[.)]\s+/,'')]){ const r=refsIn(s)[0]; if(r&&r.at===0) return r; }
  return null;
}

// ---- lines. A line is kept as text with only <b>, <i> and <br> in it.
const BLOCK=/^(P|DIV|LI|UL|OL|H[1-6]|TR|TABLE|THEAD|TBODY|BLOCKQUOTE|PRE|SECTION|ARTICLE|HR|DL|DT|DD)$/;
function toLines(root){
  const lines=[]; let runs=[];
  const flush=()=>{
    while(runs.length&&runs[runs.length-1].br) runs.pop();
    let html='', b=false, i=false;
    for(const r of runs){
      const nb=!r.br&&r.b, ni=!r.br&&r.i;
      if(b!==nb||i!==ni){ if(i) html+='</i>'; if(b) html+='</b>'; if(nb) html+='<b>'; if(ni) html+='<i>'; b=nb; i=ni; }
      html+=r.br?'<br>':esc(r.text);
    }
    if(i) html+='</i>'; if(b) html+='</b>';
    lines.push(/^(<\/?[bi]>|\s|\u00a0)*$/.test(html)?'':html.replace(/\s+$/,'')); runs=[];
  };
  const walk=(node,b,i,pre)=>{
    if(node.nodeType===3){
      let text=pre?node.nodeValue:node.nodeValue.replace(/[\n\r\t ]+/g,' ');
      if(!runs.length) text=text.replace(/^[\n\r ]+/,'');
      if(text) runs.push({text,b,i});
      return;
    }
    if(node.nodeType!==1||/^(SCRIPT|STYLE|META|LINK|TITLE|HEAD|TEMPLATE)$/.test(node.tagName)) return;
    const tag=node.tagName;
    if(tag==='BR'){ runs.push({br:true}); return; }
    const w=node.style.fontWeight, s=node.style.fontStyle;
    b=w?(w==='bold'||w==='bolder'||+w>=600):b||/^(B|STRONG|H[1-6])$/.test(tag);
    i=s?s==='italic':i||tag==='I'||tag==='EM';
    pre=pre||tag==='PRE'||/^pre/.test(node.style.whiteSpace);
    if(!BLOCK.test(tag)){ node.childNodes.forEach(n=>walk(n,b,i,pre)); return; }
    if(runs.length) flush();
    const before=lines.length;
    node.childNodes.forEach(n=>walk(n,b,i,pre));
    if(runs.length||lines.length===before) flush();
  };
  root.childNodes.forEach(n=>walk(n,false,false,false));
  if(runs.length) flush();
  return lines;
}
const parsed=html=>new DOMParser().parseFromString(html,'text/html').body;
// whatever comes from storage or another device is cleaned again before it is shown
const clean=lines=>(Array.isArray(lines)?lines:[]).map(l=>toLines(parsed(`<div>${l}</div>`))[0]||'');
const textOf=html=>parsed(html.replace(/<br>/g,'\n')).textContent;

function linkUp(p){
  const walker=document.createTreeWalker(p,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT), nodes=[];
  let all='';
  while(walker.nextNode()){
    const n=walker.currentNode;
    if(n.nodeType===3){ nodes.push([n,all.length]); all+=n.nodeValue; }
    else if(n.tagName==='BR') all+='\n';
  }
  const refs=refsIn(all).reverse();
  for(const [node,start] of nodes) for(const r of refs){
    const from=Math.max(r.at-start,0), to=Math.min(r.at+r.len-start,node.nodeValue.length);
    if(from>=to) continue;
    const mid=node.splitText(from); mid.splitText(to-from);
    const b=document.createElement('button'); b.type='button'; b.className='ref';
    Object.assign(b.dataset,{book:r.book,ch:r.ch,v:r.v,c2:r.c2,v2:r.v2,ff:r.ff});
    b.textContent=mid.nodeValue; mid.replaceWith(b);
  }
}
// entries go in Bible order; headings and blank lines stay where they are
function ordered(lines){
  const out=lines.slice(); let slots=[];
  const settle=()=>{
    const sorted=slots.map(n=>({line:lines[n],r:leading(textOf(lines[n]))}))
      .sort((x,y)=>rank(x.r.book)-rank(y.r.book)||x.r.ch-y.r.ch||x.r.v-y.r.v||x.r.c2-y.r.c2||x.r.v2-y.r.v2);
    slots.forEach((n,k)=>out[n]=sorted[k].line); slots=[];
  };
  lines.forEach((l,n)=>{ if(!l) return; if(leading(textOf(l))) slots.push(n); else settle(); });
  settle();
  return out;
}
// ---- asking Claude
// A grammar entry is its reference and what was asked, then the Greek, then Claude's answer or the wait for it.
const ANSWER='<br><br><i>From Claude:</i><br>', WAITING='<br><br><i>Waiting for Claude’s answer.</i>';
const CLAUDE_URL='https://bible-progress-sync.marklavalley.workers.dev/?';   // then grammar or background
// plain text from Claude: its bold, italic and headings are kept
const formatted=t=>t.replace(/\r/g,'').trim().replace(/\n{3,}/g,'\n\n').split('\n')
  .map(l=>esc(l).replace(/^#{1,6}\s*(.*)$/,'<b>$1</b>').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>')
    .replace(/(^|[^*])\*(?![\s*])([^*]+?)\*/g,'$1<i>$2</i>')).join('<br>');
function grammarParts(line){
  const base=line.split(WAITING)[0].split(ANSWER)[0];
  const rows=textOf(base).split('\n'), [ref,...focus]=rows[0].split(' — ');
  return {base,ref,focus:focus.join(' — '),greek:rows.slice(1).join('\n').trim()};
}
const answered=(line,answer)=>grammarParts(line).base+ANSWER+formatted(answer);
// the sync service holds the key to Claude. Gives back {answer}, or {why} there is none.
async function askClaude(line,kind){
  const pass=localStorage.getItem('sync_passphrase')||'';
  if(!pass) return {why:'sync'};
  const {ref,focus,greek}=grammarParts(line);
  try{
    const r=await fetch(CLAUDE_URL+kind,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','X-Auth-Key':pass},
      body:JSON.stringify({ref,focus,greek})});
    if(r.status===401) return {why:'sync'};
    const d=await r.json();          // a service without this yet sends back no answer and no error
    return d.answer?{answer:String(d.answer)}:{why:d.error||'setup'};
  }catch(e){ return {why:'offline'}; }
}

const WAIT=45*60*1000, URL_='https://bible-progress-sync.marklavalley.workers.dev/';
const SHORT='Gen|Ex|Lev|Num|Deut|Josh|Judg|Ruth|1 Sam|2 Sam|1 Kgs|2 Kgs|1 Chron|2 Chron|Ezra|Neh|Esth|Job|Ps|Prov|Ecc|Song|Isa|Jer|Lam|Ezek|Dan|Hos|Joel|Amos|Obad|Jonah|Mic|Nah|Hab|Zeph|Hag|Zech|Mal|Mt|Mk|Lk|Jn|Acts|Rom|1 Cor|2 Cor|Gal|Eph|Phil|Col|1 Thess|2 Thess|1 Tim|2 Tim|Titus|Phlm|Heb|Jam|1 Pet|2 Pet|1 Jn|2 Jn|3 Jn|Jude|Rev|Tob|Jdt|Esth|Wis|Sir|Bar|1 Macc|2 Macc'.split('|');
// a reference as the lists write it
function written(r){
  const v=r.v, to=r.v2;
  let p;
  if(ONE_CHAPTER.has(r.book)) p=v?(to&&to!==v?`${v}-${to}`:`${v}`):'';
  else if(r.book===68) p=`${String.fromCharCode(64+r.ch)}${v?':'+v+(!to?'ff':to!==v?'-'+to:''):''}`;   // Esth C:14
  else if(r.c2!==r.ch) p=`${r.ch}${v?':'+v:''}-${r.c2}${to?':'+to:''}`;
  else p=v?`${r.ch}:${v}${!to?'ff':to!==v?'-'+to:''}`:`${r.ch}`;
  return `${SHORT[r.book]} ${p}`.trim();
}
const refKey=r=>[r.book,r.ch,r.v,r.c2,r.v2].join('.');

const HEADING=/^\s*\p{Lu}[\p{Lu}’'&-]{2,}(?![\p{L}])/u;
const fold=s=>s.toUpperCase().replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const SMALL=new Set(['A','AN','THE','OF','AND']);
// the words that matter, singular, in any order: "man's anger" is "ANGER, MAN’S"
const same_=s=>fold(s).split(' ').filter(w=>!SMALL.has(w))
  .map(w=>w.length>3&&w.endsWith('S')&&!w.endsWith('SS')?w.slice(0,-1):w).sort().join(' ');

// ---- a question: a reference with “Question” or “?” straight after it
function askedIn(line,refs){
  for(let i=0;i<refs.length;i++){
    const tail=line.slice(refs[i].at+refs[i].len);
    const m=/^(?:\s*ff(?![\p{L}])\.?)?[\s,;:.()\-–—>→“”"‘’']*(\?|questions?(?![\p{L}]))/iu.exec(tail);
    if(!m) continue;
    // references joined straight onto it share the question
    let from=i;
    while(from&&/^[\s;,&]*(?:and\s*)?$/i.test(line.slice(refs[from-1].at+refs[from-1].len,refs[from].at))) from--;
    let text=tail.slice(m[0].length).replace(/^[\s,;:.?!)\-–—]+/,'');
    if(/[“"‘']/.test(m[0])) text=text.replace(/^[”"’'][\s,;:.?!\-–—]*/,'');
    text=text.trim();
    // "Is this like Ps 2:7?" keeps the words that came before
    if(!text&&m[1]==='?'&&/\p{L}/u.test(line.slice(0,refs[from].at))) text=line.trim();
    return {refs:refs.slice(from,i+1),text};
  }
  return null;
}
const refsKey=list=>list.map(refKey).join(',');

// ---- "πιστεύω vocab" and "Rom 5:1 grammar"
const VOCAB=/(?<![\p{L}])vocab(?:ulary)?(?![\p{L}])/iu, GRAMMAR=/(?<![\p{L}])grammar(?![\p{L}])/iu;
const GK='[\\p{Script=Greek}\\p{M}]+[’᾽]?', GAP='[\\s,·:.()\\-–—“”"]*';
// for each "vocab", the Greek words just before it, or else just after it
function wordsAsked(part){
  // an English letter left on the end of a Greek word by the keyboard is dropped
  const text=part.replace(/(\p{Script=Greek}\p{M}*)[a-z]+(?!\p{L})/giu,'$1');
  const out=[];
  for(const m of text.matchAll(new RegExp(VOCAB.source,'giu'))){
    const before=new RegExp(`(?:${GK}${GAP})+$`,'u').exec(text.slice(0,m.index));
    const after=new RegExp(`^${GAP}(?:${GK}${GAP})+`,'u').exec(text.slice(m.index+m[0].length));
    const run=before||after;
    if(run) out.push(...run[0].match(new RegExp(GK,'gu')).filter(w=>/\p{L}/u.test(w)));
  }
  return [...new Set(out)];
}
function grammarAsked(line,refs){
  let end=refs[0].at+refs[0].len, i=1;
  while(i<refs.length&&/^[\s;,&]*(?:and\s*)?$/i.test(line.slice(end,refs[i].at))){ end=refs[i].at+refs[i].len; i++; }
  const m=GRAMMAR.exec(line.slice(end)); if(!m) return null;
  const trim=t=>t.replace(/^[\s,;:.?()\-–—>→“”"]+|[\s,;:.()\-–—“”"]+$/g,'');
  const focus=[trim(line.slice(end,end+m.index)),trim(line.slice(end+m.index+m[0].length))].filter(Boolean).join(' · ');
  return {refs:refs.slice(0,i),focus};
}
// ---- "Lk 2:1 bb Who was Quirinius?" goes to Bible Backgrounds, for Claude to answer
const BB=/(?<![\p{L}\p{N}])bb(?![\p{L}\p{N}])[\s:.,)\]\-–—]*/iu;
function backgroundAsked(line,refs){
  let end=refs[0].at+refs[0].len, i=1;
  while(i<refs.length&&/^[\s;,&]*(?:and\s*)?$/i.test(line.slice(end,refs[i].at))){ end=refs[i].at+refs[i].len; i++; }
  const m=BB.exec(line.slice(end)); if(!m) return null;
  const trim=t=>t.replace(/^[\s,;:.\-–—>→“”"]+|[\s,;:\-–—“”"(\[]+$/g,'');
  const text=[trim(line.slice(end,end+m.index)),trim(line.slice(end+m.index+m[0].length))].filter(Boolean).join(' · ');
  return {refs:refs.slice(0,i),text};
}
// ---- one line may hold several entries, set off by semicolons: "Lk 1:22 Signs; Tob 12:15 Angels"
function entries(line){
  const parts=line.split(';');
  if(!parts.some(p=>VOCAB.test(p))) return byReference(line);
  // a word for the vocabulary stands on its own between semicolons
  const out=[]; let run=[];
  const settle=()=>{ if(run.length) out.push(...byReference(run.join(';'))); run=[]; };
  for(const p of parts) if(VOCAB.test(p)){ settle(); out.push(p); } else run.push(p);
  settle();
  return out;
}
function byReference(line){
  let refs=refsIn(line);
  if(!refs.length) refs=refsIn(line.replace(/\p{L}+/gu,w=>w[0].toUpperCase()+w.slice(1)));
  const out=[]; let from=0;
  for(const r of refs){
    const m=/;\s*$/.exec(line.slice(from,r.at)); if(!m) continue;
    // the last entry is over if it says something besides its references
    let rest='', at=from;
    for(const x of refs) if(x.at>=from&&x.at<r.at){ rest+=line.slice(at,x.at); at=x.at+x.len; }
    if(!/[\p{L}?]/u.test(rest+line.slice(at,r.at))) continue;
    out.push(line.slice(from,from+m.index)); from=r.at;
  }
  out.push(line.slice(from));
  return out;
}
// "Lk 1:22 Signs", "Isa 11:6-9 — Under Apocalyptic, …": a topic after the reference, unmarked
function follows(line,refs,known){
  if(/\p{L}/u.test(line.slice(0,refs[0].at))) return null;
  let end=refs[0].at+refs[0].len, i=1;
  while(i<refs.length&&/^[\s;,&]*(?:and\s*)?$/i.test(line.slice(end,refs[i].at))){ end=refs[i].at+refs[i].len; i++; }
  if(i<refs.length) return null;
  const tail=line.slice(end).replace(/^\s*ff(?![\p{L}])\.?/,'');
  const sep=/^[\s,.:>→()\-–—]*/.exec(tail)[0];
  const name=tail.slice(sep.length).replace(/[\s,;:.!()\-–—]+$/,'');
  if(!/^\p{L}/u.test(name)) return null;
  const words=name.split(/\s+/).length;
  // a sentence about the verse is not a topic: it must be short, or set off by a dash
  const short=/[\-–—:>→]/.test(sep)?words<=14:words<=6&&/^\p{Lu}/u.test(name);
  return known(name)||short?{at:end,name,after:true}:null;
}

// ---- what a note asks for
function itemsIn(note,known){
  const out=[];
  for(const line of note.replace(/[\u2061-\u2064]/g,'').split('\n').flatMap(entries)){
    const vocab=wordsAsked(line);
    if(vocab.length){ for(const word of vocab) out.push({vocab:true,word,key:`v|${plain(word)}`}); continue; }
    let refs=refsIn(line);
    if(!refs.length) refs=refsIn(line.replace(/\p{L}+/gu,w=>w[0].toUpperCase()+w.slice(1)));
    if(!refs.length) continue;
    const g=grammarAsked(line,refs);
    if(g){ out.push({...g,grammar:true,key:`g|${refsKey(g.refs)}|${fold(g.focus)}`}); continue; }
    const b=backgroundAsked(line,refs);
    if(b){ out.push({...b,background:true,key:`b|${refsKey(b.refs)}|${fold(b.text)}`}); continue; }
    const q=askedIn(line,refs);
    if(q){ out.push({...q,question:true,key:`q|${refsKey(q.refs)}|${fold(q.text)}`}); continue; }
    const holds=(a,b)=>refs.some(r=>r.at>=a&&r.at<b);
    let topics=[...line.matchAll(/[“"]([^“”"]{2,80})[”"]/g)]
      .filter(m=>!holds(m.index,m.index+m[0].length)).map(m=>({at:m.index,name:m[1]}));
    if(!topics.length){ const m=/(?:>|→)\s*([^>→]{2,80})$/.exec(line); if(m&&!holds(m.index,line.length)) topics=[{at:m.index,name:m[1]}]; }
    topics=topics.map(t=>({...t,name:t.name.replace(/^[\s,;:.]+|[\s,;:.!?]+$/g,'')})).filter(t=>same_(t.name));
    let marked=true;
    if(!topics.length){ const t=follows(line,refs,known); if(t) topics=[t]; }
    if(!topics.length){
      // no marks: only when what is left beside the references is exactly a topic you have
      let rest='', at=0;
      for(const r of refs){ rest+=line.slice(at,r.at)+' '; at=r.at+r.len; }
      rest=(rest+line.slice(at)).replace(/^[\s;,.:()\-–—]+|[\s;,.:()\-–—]+$/g,'');
      if(!rest||!known(rest)) continue;
      topics=[{at:line.length,name:rest}]; marked=false;
    }
    // a long quotation is the verse being quoted, not a topic
    topics=topics.filter(t=>t.after||t.name.split(/\s+/).length<6||known(t.name));
    if(!topics.length) continue;
    for(const r of refs){
      const t=topics.find(t=>t.at>r.at)||topics[topics.length-1];
      out.push({ref:r,topic:t.name,marked,key:`${refKey(r)}|${same_(t.name)}`});
    }
  }
  return out;
}

// ---- the lists and their topics
const stored=()=>{ try{ return JSON.parse(localStorage.getItem('lists'))||{}; }catch(e){ return {}; } };
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
// a topic runs from its heading in capitals to the next one
function topicsIn(all){
  const out=[];
  for(const [id,x] of Object.entries(all)){
    if(!x||x.gone) continue;
    const lines=clean(x.lines), texts=lines.map(textOf);
    let now=null;
    const end=at=>{ if(!now) return; while(at>now.from+1&&!texts[at-1].trim()) at--; now.to=at; out.push(now); now=null; };
    texts.forEach((text,n)=>{
      if(!HEADING.test(text)||!(n===0||!texts[n-1].trim()||/^\s*<b>/.test(lines[n]))) return;
      end(n);
      const bold=/^\s*<b>(.*?)<\/b>/.exec(lines[n]), ref=refsIn(text)[0];
      let title=bold?textOf(bold[1]):text.slice(0,ref?ref.at:text.length).split(/\s(?:--|—|–)\s/)[0];
      title=title.replace(/[\s:;,(—–-]+$/,'').trim()||text.trim();
      now={id,list:String(x.name),title:title.slice(0,80),from:n};
    });
    end(texts.length);
  }
  return out;
}
const likely=list=>/topic/i.test(list);
// the list that new topics go into
function mainList(topics){
  const count={};
  for(const t of topics) if(!t.whole) count[t.id]=(count[t.id]||0)+1;
  const name=id=>topics.find(t=>t.id===id).list;
  return Object.keys(count).sort((a,b)=>likely(name(b))-likely(name(a))||count[b]-count[a])[0];
}
function book(all){
  const topics=topicsIn(all);
  const headed=new Set(topics.map(t=>t.id));
  // a list that is itself one topic, such as a list named "Angels"
  for(const [id,x] of Object.entries(all)) if(x&&!x.gone&&!headed.has(id)) topics.push({id,list:String(x.name),title:String(x.name),whole:true});
  return topics;
}
// "ALIEN -- see MIXED MULTITUDE" leads on
function follow(t,topics,all){
  if(t.whole||t.to-t.from>1) return t;
  const m=/(?:--|—|–)\s*see\s+(.+)$/i.exec(textOf(clean(all[t.id].lines)[t.from]));
  if(!m) return t;
  const want=m[1].split(/[;(]/)[0];
  const mine=topics.filter(x=>x!==t&&x.id===t.id);
  const exact=mine.filter(x=>same_(x.title)===same_(want));
  const begun=mine.filter(x=>fold(x.title).startsWith(fold(want)));
  return exact[0]||(begun.length===1?begun[0]:null);
}
// the topics a name could mean: one is obvious, none or several are asked about
function find(name,topics,all){
  let found=topics.filter(t=>same_(t.title)===same_(name));
  const exact=found.filter(t=>fold(t.title)===fold(name)); if(exact.length) found=exact;
  const best=found.filter(t=>likely(t.list)); if(best.length) found=best;
  if(found.length!==1) return {found};
  const end=follow(found[0],topics,all);
  return end?{one:end,found}:{found:[]};
}
// one letter more, less or different
function typo(a,b){
  if(a.length<5||b.length<5||Math.abs(a.length-b.length)>1) return false;
  let i=0; while(i<a.length&&a[i]===b[i]) i++;
  return a.slice(i+1)===b.slice(i+1)||a.slice(i+1)===b.slice(i)||a.slice(i)===b.slice(i+1);
}
function near(name,topics){
  const words=same_(name).split(' ').filter(w=>w.length>2);
  const like=w=>words.some(q=>w.startsWith(q.slice(0,4))||typo(w,q));
  const first=t=>like(same_(fold(t.title).split(' ')[0]))?0:1;
  return topics.map(t=>({t,n:same_(t.title).split(' ').filter(like).length}))
    .filter(x=>x.n).sort((a,b)=>b.n-a.n||first(a.t)-first(b.t)||a.t.title.length-b.t.title.length).slice(0,3).map(x=>x.t);
}
// "Under Apocalyptic, Things So Good…": the topic, then the line within it
function resolve(name,topics,all){
  const direct=find(name,topics,all);
  const m=/^under\s+([^,:]+?)\s*(?:[,:]\s*(.+))?$/i.exec(name);
  if(direct.one||direct.found.length||!m) return direct;
  let got=find(m[1],topics,all);
  if(!got.one&&!got.found.length){
    const begun=topics.filter(t=>fold(t.title).startsWith(fold(m[1])+' '));
    const end=begun.length===1&&follow(begun[0],topics,all);
    if(end) got={one:end,found:[end]};
  }
  return got.one||got.found.length?{...got,sub:m[2]||''}:direct;
}

// ---- putting a reference in
const before_=(a,b)=>rank(a.book)-rank(b.book)||a.ch-b.ch||a.v-b.v;
// where in a line's html a place in its words falls
function htmlAt(html,pos){
  let i=0, n=0;
  while(i<html.length&&n<pos){
    if(html[i]==='<'){ const br=html.startsWith('<br',i); i=html.indexOf('>',i)+1; if(br) n++; continue; }
    if(html[i]==='&') i=html.indexOf(';',i)+1; else i++;
    n++;
  }
  return i;
}
function inLine(html,ref){
  const text=textOf(html), refs=refsIn(text), add=esc(written(ref));
  const put=(at,s)=>{ const i=htmlAt(html,at); return html.slice(0,i)+s+html.slice(i); };
  if(!refs.length) return html+' '+add;
  // before the first later one that will still read the same with something put in front of it
  const next=refs.find(r=>before_(r,ref)>0&&(/^(?:[123]\s?)?\p{L}/u.test(text.slice(r.at))||r.book===ref.book&&/^\d+:/.test(text.slice(r.at))));
  if(next) return put(next.at,add+'; ');
  const last=refs[refs.length-1];
  return put(last.at+last.len,'; '+add);
}
// only a heading and references on the line
function bare(html){
  const text=textOf(html), cut=/--|—|–/.exec(text); if(!cut) return false;
  const tail=text.slice(cut.index+cut[0].length), refs=refsIn(tail); if(!refs.length) return false;
  let rest='', at=0;
  for(const r of refs){ rest+=tail.slice(at,r.at); at=r.at+r.len; }
  return /^[\s;,.]*$/.test(rest+tail.slice(at));
}
function covered(lines,ref){
  const top=(c,v)=>c*1000+(v||999);
  return lines.some(l=>refsIn(textOf(l)).some(r=>r.book===ref.book
    &&r.ch*1000+r.v<=ref.ch*1000+ref.v&&top(r.c2,r.v2)>=top(ref.c2,ref.v2)));
}
// changes all[t.id].lines; false if it was there already
function addRef(all,t,ref){
  const lines=all[t.id].lines.slice(), shown=clean(lines);
  if(covered(t.whole?shown:shown.slice(t.from,t.to),ref)) return false;
  if(t.whole){ lines.push(esc(written(ref))); all[t.id]={...all[t.id],lines:ordered(lines),t:Date.now()}; return true; }
  let also=-1;
  for(let n=t.from;n<t.to;n++) if(/^\s*Also\s*:/i.test(textOf(shown[n]))) also=n;
  if(also>=0) lines[also]=inLine(shown[also],ref);
  else if(t.to-t.from===1&&bare(shown[t.from])) lines[t.from]=inLine(shown[t.from],ref);
  else lines.splice(t.to,0,'Also: '+esc(written(ref)));
  all[t.id]={...all[t.id],lines,t:Date.now()};
  return true;
}
// a reference into a named line within a topic, made if it is not there; false if it had it
function addSub(all,t,ref,sub){
  const lines=all[t.id].lines.slice(), shown=clean(lines);
  const from=t.whole?0:t.from, to=t.whole?lines.length:t.to;
  let at=-1, also=-1;
  for(let n=from;n<to;n++){
    const text=textOf(shown[n]);
    if(fold(text.split(':')[0])===fold(sub)) at=n;
    if(/^\s*Also\s*:/i.test(text)) also=n;
  }
  if(at>=0){ if(covered([shown[at]],ref)) return false; lines[at]=inLine(shown[at],ref); }
  else lines.splice(also>=0?also:to,0,`${esc(sub)}: ${esc(written(ref))}`);
  all[t.id]={...all[t.id],lines,t:Date.now()};
  return true;
}
const addTo=(all,t,ref,sub)=>sub?addSub(all,t,ref,sub):addRef(all,t,ref);
// a new heading, in its place in the alphabet
function newTopic(all,id,name,refs){
  const lines=all[id].lines.slice();
  const line=`<b>${esc(name.toUpperCase())}</b> -- ${refs.slice().sort(before_).map(r=>esc(written(r))).join('; ')}`;
  const topics=topicsIn(all).filter(t=>t.id===id);
  const next=topics.find(t=>fold(t.title).localeCompare(fold(name))>0);
  const gapBefore=n=>{ let g=0; while(n-g>0&&!textOf(lines[n-g-1]).trim()) g++; return Array(g||1).fill(''); };
  if(next) lines.splice(next.from,0,line,...gapBefore(next.from));
  else{ while(lines.length&&!textOf(lines[lines.length-1]).trim()) lines.pop(); lines.push(...(lines.length?['','']:[]),line); }
  all[id]={...all[id],lines,t:Date.now()};
}

// ---- the lists made for the purpose: one of yours by that name is used if there is one
const MADE={q:['questions',/^\s*questions?\s*$/i,'Questions'],v:['gkvocab',/^\s*greek\s+vocab(?:ulary)?\s*$/i,'Greek Vocab'],
  g:['gkgrammar',/^\s*greek\s+grammar\s*$/i,'Greek Grammar'],
  b:['backgrounds',/^\s*(?:bible\s+)?backgrounds?\s*$/i,'Bible Backgrounds']};
function listFor(all,kind){
  const [id,like,name]=MADE[kind];
  const mine=Object.entries(all).filter(([,x])=>x&&!x.gone&&like.test(x.name)).sort((a,b)=>!!b[1].t-!!a[1].t)[0];
  return mine?mine[0]:id;
}
// put in by change(), which says false when it was there already
function into(all,kind,change,undo){
  const id=listFor(all,kind), old=all[id], there=old&&!old.gone, lines=there?old.lines.slice():[], title=there?old.name:MADE[kind][2];
  const after=change(lines);
  if(!after) return {what:'there',title};
  undo[id]||=there?old.lines:[];
  all[id]={...old,name:title,lines:after,t:Date.now(),gone:false};
  return {what:'filed',title};
}

// ---- Greek words and verses, fetched when first wanted
const DATA={};
const plain=(w,bare)=>{ const d=w.toLowerCase().normalize('NFD');
  return (bare?d.replace(/\p{M}/gu,''):d.replace(/\u0300/g,'\u0301')).normalize('NFC').replace(/[’᾽']$/,''); };
async function fetched(url){ const r=await fetch(url); if(!r.ok) throw new Error(r.status); return r.json(); }
function indexWords(d){
  const at=[new Map(),new Map(),new Map(),new Map()];
  const add=(m,k,v)=>{ const list=m.get(k)||[]; for(const x of v) if(!list.includes(x)) list.push(x); m.set(k,list); };
  for(const lemma of Object.keys(d.w)){ add(at[0],plain(lemma),[lemma]); add(at[2],plain(lemma,true),[lemma]); }
  for(const [form,lemmas] of Object.entries(d.f)){ add(at[1],plain(form),lemmas); add(at[3],plain(form,true),lemmas); }
  return {w:d.w,at};
}
// the dictionary words a typed word could be: as headed, as printed, then without accents
function lemmasOf(word){
  const {at}=DATA.words;
  return at[0].get(plain(word))||at[1].get(plain(word))||at[2].get(plain(word,true))||at[3].get(plain(word,true))||[];
}
async function need(items){
  try{ if(!DATA.words&&items.some(x=>x.vocab)) DATA.words=indexWords(await fetched('bible/data/words.json')); }catch(e){}
  try{ if(!DATA.nt&&items.some(x=>x.grammar)) DATA.nt=await fetched('bible/search/nt.json'); }catch(e){}
  return items.filter(x=>x.vocab?DATA.words:x.grammar?DATA.nt:true);
}
function addVocab(all,x,undo){
  const found=lemmasOf(x.word); if(!found.length) return {what:'lost',title:'not in the Greek New Testament'};
  const lemma=found[0], [n,meaning]=DATA.words.w[lemma];
  const head=l=>{ const m=/^<b>(.*?)<\/b>/.exec(l); return m?plain(textOf(m[1]),true):''; };
  const line=`<b>${esc(lemma)}</b> — ${n===1?'once':n.toLocaleString('en-US')+' times'} in the Greek New Testament<br>`
    +(meaning?`${meaning}<br><i>Abbott-Smith</i>`:'<i>Abbott-Smith has no entry under this spelling.</i>')
    +(found.length>1?`<br><i>${esc(x.word)} could also be from ${esc(found.slice(1).join(', '))}.</i>`:'');
  const r=into(all,'v',lines=>{
    if(lines.some(l=>/^<b>(.*?)<\/b>/.exec(l)?.[1]===esc(lemma))) return null;
    // in the order of the Greek alphabet
    const next=lines.findIndex(l=>head(l)&&head(l).localeCompare(plain(lemma,true),'el')>0);
    if(next<0) lines.push(...(lines.length?['']:[]),line); else lines.splice(next,0,line,'');
    return lines;
  },undo);
  return r;
}
// the Greek of a New Testament passage (five verses at most)
function passage(r){
  const nt=DATA.nt, b=r.book-39;
  if(b<0||r.book>65||!r.v) return null;
  const last=r.c2===r.ch?(r.v2||r.v+4):999;
  const verses=nt.v.filter(v=>v[0]===b&&v[1]===r.ch&&parseInt(v[2],10)>=r.v&&parseInt(v[2],10)<=last).slice(0,5);
  return verses.length?verses.map(v=>(verses.length>1?v[2]+' ':'')+v[4]).join(' '):null;
}
function addGrammar(all,x,undo){
  const head=esc(listing(x.refs))+(x.focus?` — ${esc(x.focus)}`:'');
  const got=x.refs.map(passage).filter(Boolean);
  const line=head+(got.length?`<br>${got.map(esc).join(' … ')}`:'')+WAITING;
  return into(all,'g',lines=>{
    const start=fold(head);
    if(lines.some(l=>fold(textOf(l.split('<br>')[0]))===start)) return null;
    lines.push(line);
    return ordered(lines);
  },undo);
}
function addBackground(all,x,undo){
  const head=esc(listing(x.refs))+(x.text?` — ${esc(x.text)}`:'');
  return into(all,'b',lines=>{
    if(lines.some(l=>fold(textOf(l.split('<br>')[0]))===fold(textOf(head)))) return null;
    lines.push(head+WAITING);
    return ordered(lines);
  },undo);
}
function addQuestion(all,x,undo){
  const head=esc(listing(x.refs)), line=x.text?`${head} -- ${esc(x.text)}`:head;
  return into(all,'q',lines=>{
    if(clean(lines).some(l=>fold(textOf(l))===fold(textOf(line)))) return null;
    lines.push(line);
    return ordered(lines);
  },undo);
}

// one item into the lists: 'filed', 'there' already, or 'ask' which topic
function put(all,x,undo){
  if(x.question) return addQuestion(all,x,undo);
  if(x.background) return addBackground(all,x,undo);
  if(x.vocab) return addVocab(all,x,undo);
  if(x.grammar) return addGrammar(all,x,undo);
  const topics=book(all), {one,found,sub}=resolve(x.topic,topics,all);
  if(!one) return {what:'ask',topics,found};
  const was=all[one.id], title=sub?`${one.title} › ${sub}`:one.title;
  if(!addTo(all,one,x.ref,sub)) return {what:'there',title};
  undo[one.id]||=was.lines;
  return {what:'filed',title};
}
function gather(asks,x,found){
  const k=same_(x.topic);
  if(!asks.has(k)) asks.set(k,{name:x.topic,found,items:[]});
  asks.get(k).items.push(x);
}

// ---- what has been dealt with, saved like a note ("fl_<day>") so every device knows
const done=d=>{ try{ return JSON.parse(getNote('fl_'+d))||{}; }catch(e){ return {}; } };
function mark(d,key,what){ const all=done(d); all[key]=what; setNote('fl_'+d,JSON.stringify(all)); }
function waiting(day){
  const out=[];
  const known=name=>book(stored()).some(t=>same_(t.title)===same_(name));
  for(let i=0;i<localStorage.length;i++){
    const m=/^n_(\d+)$/.exec(localStorage.key(i)); if(!m) continue;
    const d=+m[1];
    if(d===editingDay||(day===undefined?Date.now()-getNoteTs(d)<WAIT:d!==day)) continue;
    const dealt=done(d);
    for(const x of itemsIn(getNote(d),known)) if(!dealt[x.key]) out.push({...x,d});
  }
  return out;
}

// ---- the same lists as the Lists page, brought up to date, changed, and sent back
const sameList=(a,b)=>!!a.gone===!!b.gone&&a.name===b.name&&JSON.stringify(a.lines)===JSON.stringify(b.lines);
async function withLists(change){
  const pass=localStorage.getItem('sync_passphrase')||'';
  const headers={'Content-Type':'application/json','X-Auth-Key':pass};
  let server={};
  if(pass) try{
    const res=await fetch(URL_,{cache:'no-store',headers});
    if(!res.ok) return false;
    server=(await res.json()).notes||{};
  }catch(e){ return false; }
  const all=stored(), copies={};
  for(const [key,e] of Object.entries(server)){
    if(key.startsWith('fl_')){ if(e.t>getNoteTs(key)&&e.v){ localStorage.setItem('n_'+key,e.v); localStorage.setItem('nt_'+key,String(e.t)); } continue; }
    if(!key.startsWith('ls_')) continue;
    const id=key.slice(3), mine=all[id];
    if(mine&&e.t===mine.sent) continue;
    let other={gone:true,name:'',lines:[]};
    if(e.v) try{ const x=JSON.parse(e.v); other={name:String(x.name),lines:clean(x.lines)}; }catch(err){ continue; }
    if(mine&&mine.t!==mine.sent&&!mine.gone&&!sameList(mine,other)) copies[newId()]={name:`${mine.name} (other copy)`,lines:mine.lines,t:Date.now()};
    all[id]={...other,t:e.t,sent:e.t};
  }
  Object.assign(all,copies);
  change(all);
  try{ localStorage.setItem('lists',JSON.stringify(all)); }catch(e){ return false; }
  if(!pass) return true;
  const notes={};
  for(const [id,x] of Object.entries(all)) if(x.t!==x.sent) notes['ls_'+id]={v:x.gone?'':JSON.stringify({name:x.name,lines:x.lines}),t:x.t};
  if(Object.keys(notes).length) try{
    const put=await fetch(URL_,{method:'POST',cache:'no-store',headers,body:JSON.stringify({checks:{},notes})});
    if(put.ok){
      const now=stored();
      for(const [key,e] of Object.entries(notes)){ const x=now[key.slice(3)]; if(x&&x.t===e.t) x.sent=e.t; }
      localStorage.setItem('lists',JSON.stringify(now));
    }
  }catch(e){}   // the Lists page sends it later
  return true;
}

// ---- the card at the foot of the page
const style=document.createElement('style');
style.textContent=`#filing{position:fixed;left:8px;right:8px;top:50%;transform:translateY(-50%);z-index:160;max-width:520px;margin:0 auto;max-height:75vh;overflow:auto;box-sizing:border-box;padding:14px 16px;background:var(--bg,#fbf7ee);color:var(--ink,#222);border:1px solid var(--gold,#a8894a);border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.28);font:16px/1.4 var(--serif,serif)}
#filing p{margin:0 0 8px}#filing small{display:block;color:var(--mut,#777);font-style:italic}
#filing div{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
#filing button,#filing select{font:15px var(--serif,serif);color:inherit;background:transparent;border:1px solid var(--line,#ccc);border-radius:8px;padding:8px 12px;cursor:pointer;max-width:100%}
#filing h4{margin:12px 0 4px;font-size:14px;color:var(--mut,#777);font-weight:600}
#filing button.go{border-color:var(--gold,#a8894a);font-weight:600}`;
document.head.append(style);
const card=document.createElement('div'); card.id='filing'; card.hidden=true; card.setAttribute('role','dialog'); card.setAttribute('aria-label','Filing from your notes');
document.body.append(card);
function show(html,buttons){
  card.innerHTML=html+'<div></div>';
  const row=card.lastElementChild;
  return new Promise(answer=>{
    const close=a=>{ card.hidden=true; answer(a); };
    for(const b of buttons){
      if(b.options){
        const s=document.createElement('select'); s.setAttribute('aria-label',b.label);
        s.innerHTML=`<option value="">${esc(b.label)}</option>`+b.options.map((t,i)=>`<option value="${i}">${esc(t.title)}</option>`).join('');
        s.onchange=()=>{ if(s.value!=='') close({topic:b.options[+s.value]}); };
        row.append(s); continue;
      }
      const el=document.createElement('button'); el.type='button'; el.textContent=b.text; if(b.go) el.className='go';
      el.onclick=()=>close(b.value); row.append(el);
    }
    card.hidden=false;
  });
}
const listing=refs=>refs.map(written).join('; ');
const named=x=>x.vocab?x.word:x.question||x.grammar||x.background?listing(x.refs):written(x.ref);
const SPECIAL={question:['Questions','text'],vocab:['Greek Vocab',''],grammar:['Greek Grammar','focus'],background:['Bible Backgrounds','text']};
const special=x=>SPECIAL[Object.keys(SPECIAL).find(k=>x[k])];
const dayName=d=>PLAN[d]?formatDate(PLAN[d].date):'';

// ---- what was filed quietly and still waits for Claude, so the answer arrives quietly too (kept on this device)
const quietRefs=()=>{ try{ return JSON.parse(localStorage.getItem('filing_quiet'))||[]; }catch(e){ return []; } };

// ---- every grammar or background entry still waiting is put to Claude, one at a time
let asking=false, notBefore={};
async function answerWaiting(){
  if(asking||!localStorage.getItem('sync_passphrase')) return;
  const all=stored();
  let kind, id, line;
  for(const k of ['g','b']){
    if(Date.now()<(notBefore[k]||0)) continue;
    id=listFor(all,k); const x=all[id];
    line=x&&!x.gone&&x.lines.find(l=>l.includes(WAITING));
    if(line){ kind=k; break; }
  }
  if(!kind) return;
  asking=true;
  const later_=minutes=>{ notBefore[kind]=Date.now()+minutes*60000; setTimeout(answerWaiting,1000); };
  try{
    const r=await askClaude(line,kind==='b'?'background':'grammar');
    if(!r.answer&&r.why!=='refused'){ later_(r.why==='offline'||r.why==='busy'?5:60); return; }
    const now=r.answer?answered(line,r.answer):line.replace(WAITING,'<br><br><i>Claude could not answer this one.</i>');
    let put_=false;
    const ok=await withLists(all=>{
      const y=all[id], at=y&&!y.gone?y.lines.indexOf(line):-1;
      if(at<0) return;
      const lines=y.lines.slice(); lines[at]=now; all[id]={...y,lines,t:Date.now()}; put_=true;
    });
    if(!ok||!put_){ later_(10); return; }
    const hush=quietRefs(), at_=hush.indexOf(grammarParts(line).ref);
    if(at_>=0){ hush.splice(at_,1); localStorage.setItem('filing_quiet',JSON.stringify(hush)); }
    if(r.answer&&at_<0&&card.hidden) show(`<p>Claude answered ${esc(grammarParts(line).ref)}. It is in <b>${esc(MADE[kind][2])}</b>.</p>`,
      [{text:'Read it',go:true,value:'read'},{text:'OK'}]).then(a=>{ if(a==='read') location.href='bible/lists.html#'+id; });
    setTimeout(answerWaiting,1000);
  }finally{ asking=false; }
}

let busy=false;
const later=new Set();
async function run(day,done_){
  if(busy) return;
  // after Done, what you put off with “Ask me later” is not asked again
  let todo=waiting(day).filter(x=>(day!==undefined&&!done_)||!later.has(x.d+x.key));
  if(!todo.length) return;
  busy=true;
  try{
    const wanted=todo.length; todo=await need(todo);
    if(todo.length<wanted&&day!==undefined) await show('<p>The Greek words could not be loaded just now. They will be filed later.</p>',[{text:'OK'}]);
    const filed=[], there=[], lost=[], asks=new Map(), undo={};
    let none=false, sent=false;
    // on the timer, a day with readings still unticked is filed without a word
    const quiet=x=>day===undefined&&!isDayComplete(x.d), hush=quietRefs();
    todo.sort((a,b)=>quiet(b)-quiet(a));   // quiet ones first, so Undo on the card leaves them alone
    const ok=await withLists(all=>{
      for(const x of todo){
        if(done(x.d)[x.key]) continue;
        const r=put(all,x,quiet(x)?{}:undo);
        // anything that needs an answer waits until the day's last tick
        if(quiet(x)&&(r.what==='ask'||r.what==='lost')){ later.add(x.d+x.key); continue; }
        if(r.what==='ask'){
          if(!r.topics.length){ none=true; continue; }
          gather(asks,x,r.found); continue;
        }
        if(x.grammar||x.background) sent=true;
        mark(x.d,x.key,r.what);
        if(!quiet(x)) ({filed,there,lost})[r.what].push({x,title:r.title});
        else if(x.grammar||x.background) hush.push(listing(x.refs));
      }
    });
    if(!ok){
      if(day!==undefined) await show('<p>The lists could not be reached just now. Your note is saved, and it will be filed later.</p>',[{text:'OK'}]);
      return;
    }
    localStorage.setItem('filing_quiet',JSON.stringify(hush.slice(-50)));
    if(sent){ notBefore={}; answerWaiting(); }
    const lines=(list,between)=>list.map(f=>`<p>${esc(named(f.x))} ${between} <b>${esc(f.title)}</b></p>`).join('');
    if(filed.length){
      const a=await show('<small>Filed from your notes</small>'+lines(filed,'→')+(day!==undefined?lines(there,'is already under'):''),
        [{text:'OK',go:true,value:'ok'},{text:'Undo',value:'undo'}]);
      if(a==='undo'){
        await withLists(all=>{ for(const [id,old] of Object.entries(undo)) all[id]={...all[id],lines:old,t:Date.now()}; });
        for(const f of filed) mark(f.x.d,f.x.key,'undone');
      }
    }else if(there.length&&day!==undefined) await show(lines(there,'is already under'),[{text:'OK'}]);
    if(lost.length) await show(lost.map(f=>`<p><b>${esc(f.x.word)}</b>: I could not find this word in the Greek New Testament.</p>`).join(''),[{text:'OK'}]);
    if(none){
      todo.forEach(x=>later.add(x.d+x.key));
      const a=await show('<p>There are no lists on this device yet, so nothing was filed. Put your Bible Topics list on the Lists page first.</p>',
        [{text:'Open Lists',go:true,value:'open'},{text:'Later'}]);
      if(a==='open') location.href='bible/lists.html';
    }
    await askAll(asks);
  }finally{ busy=false; }
}
async function askAll(asks){
  const list=[...asks.values()];
  for(let i=0;i<list.length;i++)
    if(await question(list[i],list.length-i)==='stop'){
      for(const ask of list.slice(i)) ask.items.forEach(x=>later.add(x.d+x.key));
      return;
    }
}
async function question({name,found,items},left=1){
  const all=stored(), topics=book(all), main=mainList(topics);
  const refs=items.map(x=>x.ref);
  const several=found.length>1;
  const choices=several?found.slice(0,4):near(name,topics);
  const headings=topics.filter(t=>!t.whole||!main).sort((a,b)=>a.title.localeCompare(b.title));
  const where=t=>found.length>1&&new Set(found.map(f=>f.id)).size>1?` (${t.list})`:'';
  const buttons=choices.map((t,i)=>({text:`Put under ${t.title}${where(t)}`,go:several,value:{topic:t}}));
  // "Remnant, a highway" can go in as the line "a highway" under Remnant
  const comma=!several&&/^(?:under\s+)?([^,:]+)[,:]\s*(.+)$/i.exec(name);
  const base=comma&&near(comma[1],topics)[0];
  if(base) buttons.unshift({text:`Put under ${base.title}, as “${comma[2]}”`,value:{topic:base,sub:comma[2]}});
  if(!several&&main) buttons.push({text:`Start a new topic: ${name.toUpperCase()}`,go:true,value:'new'});
  buttons.push({label:'Another topic…',options:headings},{text:'Don’t file it',value:'skip'},{text:'Ask me later',value:'later'});
  if(left>1) buttons.push({text:'Stop asking for now',value:'stop'});
  const a=await show(`<small>${esc(dayName(items[0].d))} notes${left>1?` · ${left} to choose`:''}</small><p><b>${esc(listing(refs))}</b> · “${esc(name)}”</p>
    <p>${several?'More than one topic has that name. Which one?':'You have no topic by that name. What would you like to do?'}</p>`,buttons);
  if(a==='stop') return a;
  if(a==='later'){ items.forEach(x=>later.add(x.d+x.key)); return; }
  if(a==='skip'){ items.forEach(x=>mark(x.d,x.key,'skip')); return; }
  let title='', added=false;
  const ok=await withLists(now=>{
    if(a==='new'){ if(!now[main]||now[main].gone) return; newTopic(now,main,name,refs); title=name.toUpperCase(); added=true; return; }
    for(const r of refs){
      // found again: the list may have changed, and each reference moves the lines below it
      const t=book(now).find(t=>t.id===a.topic.id&&t.title===a.topic.title);
      const end=t&&follow(t,book(now),now)||t; if(!end) return;
      addTo(now,end,r,a.sub); title=a.sub?`${end.title} › ${a.sub}`:end.title; added=true;
    }
  });
  if(!ok||!added){ items.forEach(x=>later.add(x.d+x.key)); await show('<p>That could not be filed just now. You will be asked again.</p>',[{text:'OK'}]); return; }
  items.forEach(x=>mark(x.d,x.key,'filed'));
  await show(`<small>Filed</small><p>${esc(listing(refs))} → <b>${esc(title)}</b></p>`,[{text:'OK',go:true}]);
}

// ---- "File my notes", under More: files at once, and says what was read and what was not
const allDays=()=>Object.keys(localStorage).map(k=>/^n_(\d+)$/.exec(k)).filter(Boolean).map(m=>+m[1]).sort((a,b)=>a-b);
function reading(){
  const known=name=>book(stored()).some(t=>same_(t.title)===same_(name));
  const items=[], skipped=[];
  for(const d of allDays()) for(const raw of getNote(d).split('\n').flatMap(entries)){
    const line=raw.replace(/[\u2061-\u2064]/g,'').trim(); if(!line) continue;
    const got=itemsIn(line,known);
    if(got.length){ items.push(...got.map(x=>({...x,d}))); continue; }
    if(VOCAB.test(line)){ skipped.push({d,line,why:'no Greek word that I can read'}); continue; }
    const cased=line.replace(/\p{L}+/gu,w=>w[0].toUpperCase()+w.slice(1));
    if(refsIn(line).length||refsIn(cased).length) skipped.push({d,line,why:'I could not tell which topic it is for'});
    else if(/[?“”"]|\bquestion\b/i.test(line)) skipped.push({d,line,why:'no Bible reference that I can read'});
  }
  return {items,skipped};
}
const short_=t=>t.length>70?t.slice(0,68)+'…':t;
async function check(){
  if(busy) return;
  busy=true;
  try{
    show('<p>Checking your notes…</p>',[]);
    if(typeof syncNow==='function') await syncNow();
    const read=reading(), skipped=read.skipped, items=await need(read.items);
    const filed=[], there=[], gone=[], asks=new Map(), undo={};
    const ok=await withLists(all=>{
      for(const x of items){
        const before=done(x.d)[x.key];
        if(before){
          // dealt with before: is it still in the list?
          const r=put(JSON.parse(JSON.stringify(all)),x,{});
          if(r.what==='lost') skipped.push({d:x.d,line:x.word,why:r.title});
          else (r.what==='there'?there:gone).push({x,title:r.title||x.topic});
          continue;
        }
        const r=put(all,x,undo);
        if(r.what==='ask'){ if(r.topics.length) gather(asks,x,r.found); else gone.push({x,title:x.topic}); continue; }
        if(r.what==='lost') skipped.push({d:x.d,line:x.word,why:r.title});
        else (r.what==='filed'?filed:there).push({x,title:r.title});
        mark(x.d,x.key,r.what);
      }
    });
    if(!ok){ await show('<p>Your lists could not be reached. Either there is no connection, or the sync passphrase on this device was not accepted.</p>',[{text:'OK'}]); return; }
    if(filed.some(f=>f.x.grammar||f.x.background)){ notBefore={}; answerWaiting(); }
    const rows=(head,list)=>list.length?`<h4>${head}</h4>`+list.map(f=>`<p>${esc(named(f.x))} → <b>${esc(f.title)}</b></p>`).join(''):'';
    const names=Object.values(stored()).filter(x=>!x.gone).map(x=>x.name);
    let html='<small>Your notes</small>'+rows('Filed just now',filed)+rows('Already in your lists',there)+rows('Not in your lists',gone);
    if(asks.size) html+=`<h4>${asks.size===1?'One topic needs':asks.size+' topics need'} your choice. Tap OK to choose.</h4>`;
    if(skipped.length) html+=`<h4>Not filed</h4>`+skipped.slice(-12).map(k=>`<p>“${esc(short_(k.line))}”<small>${esc(dayName(k.d))}: ${k.why}</small></p>`).join('')
      +(skipped.length>12?`<p><small>and ${skipped.length-12} earlier lines</small></p>`:'');
    if(!items.length&&!skipped.length) html+='<p>There is no note with a Bible reference on this device. Notes typed on another device appear here only when sync is on.</p>';
    html+=`<h4>This device</h4><p>Sync is ${localStorage.getItem('sync_passphrase')?'on':'off'}. Lists here: ${names.length?esc(names.join(', ')):'none'}.</p>`;
    const buttons=[{text:'OK',go:true,value:'ok'}];
    if(filed.length) buttons.push({text:'Undo',value:'undo'});
    if(gone.length) buttons.push({text:'File the missing ones',value:'again'});
    const answer=show(html,buttons); card.scrollTop=0;
    const a=await answer;
    if(a==='undo'){
      await withLists(all=>{ for(const [id,old] of Object.entries(undo)) all[id]={...all[id],lines:old,t:Date.now()}; });
      for(const f of filed) mark(f.x.d,f.x.key,'undone');
      return;
    }
    if(a==='again'){
      const back=[];
      await need(gone.map(g=>g.x));
      await withLists(all=>{
        for(const {x} of gone){
          const r=put(all,x,{});
          if(r.what==='ask'){ if(r.topics.length) gather(asks,x,r.found); continue; }
          back.push({x,title:r.title}); mark(x.d,x.key,'filed');
        }
      });
      if(back.some(f=>f.x.grammar||f.x.background)){ notBefore={}; answerWaiting(); }
      if(back.length) await show(rows('Filed',back),[{text:'OK',go:true}]);
    }
    await askAll(asks);
  }finally{ busy=false; }
}
const menu=document.querySelector('.u-more>div');
if(menu){
  const b=document.createElement('button'); b.type='button'; b.className='btn-sec'; b.textContent='File my notes';
  b.onclick=check; menu.insertBefore(b,menu.querySelector('.sg-open'));
}

const open_=window.openNote;
window.openNote=function(d){ if(!busy) card.hidden=true; open_(d); };

// once a day's readings are all ticked, Done files its note at once
const close_=window.closeNote;
window.closeNote=function(){ const d=editingDay; close_(); if(d!==null&&isDayComplete(d)) run(d,true); };

// ticking a day's last reading files that day's note at once
for(const name of ['onCheck','toggleDay']){
  const tick=window[name];
  window[name]=function(d,...rest){
    const already=isDayComplete(d);
    tick(d,...rest);
    if(!already&&isDayComplete(d)) run(d);
  };
}

const tick=()=>{ run(); answerWaiting(); };
setTimeout(tick,4000);
setInterval(()=>{ if(document.visibilityState==='visible') tick(); },60000);
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') setTimeout(tick,2500); });
})();
