// ---------- Litty Lit Games engine ----------
const SECTIONS=["Bloodbath Events","Day Events","Night Events","Feast Events","Arena Events","Endgame Events","Fatal Bloodbath Events","Fatal Day Events","Fatal Night Events","Fatal Feast Events"];
function parseEvents(txt){
  const L=txt.replace(/\r/g,"").split("\n"), out={};
  const idx=SECTIONS.map(h=>L.indexOf(h)), order=SECTIONS.map((h,i)=>[h,idx[i]]).filter(x=>x[1]>=0).sort((a,b)=>a[1]-b[1]);
  order.forEach(([h,s],k)=>{
    const e=k+1<order.length?order[k+1][1]:L.length, body=L.slice(s+1,e);
    const blocks=[];let cur=[];
    for(const l of body){ if(l.trim()===""){ if(cur.length){blocks.push(cur);cur=[];} } else cur.push(l.trim()); }
    if(cur.length) blocks.push(cur);
    if(h==="Arena Events"){
      out.arena=blocks.map(b=>{
        const a={name:b[0],survive:[],fatal:[]};let i=1,mode="";
        while(i<b.length){
          if(b[i]==="Surviving Scenarios"){mode="s";i++;continue}
          if(b[i]==="Fatal Scenarios"){mode="f";i++;continue}
          if(mode==="s"){a.survive.push({t:b[i],n:+b[i+1]});i+=2}
          else {a.fatal.push(mkFatal(b[i],b[i+1],b[i+2],b[i+3]));i+=4}
        }
        return a});
    } else if(h==="Endgame Events"){
      out.endgame=blocks.map(b=>({t:b[0],win:b[1],lose:b[2],pct:parseFloat(b[3])/100}));
    } else if(h.startsWith("Fatal")){
      out[h]=blocks.filter(b=>b.length>=4&&!/into a pit|frozen lake|begs for|alliance at breakfast/i.test(plain(b[0]))&&b[2].trim()!=="None").map(b=>mkFatal(b[0],b[1],b[2],b[3]));
    } else out[h]=blocks.filter(b=>b.length>=2&&!/builds a trap and immediately walks into it|begs for/i.test(plain(b[0]))).map(b=>tagEvent({t:b[0],n:+b[1]}));
  });
  return out;
}
const slots=s=>s==="None"?[]:s.split(",").map(x=>+x.trim().replace("Player",""));
const plain=t=>t.replace(/\(([^()]*\/[^()]*?)\d\)/g,(m,f)=>f.split("/")[0]);
function mkFatal(t,n,k,v){return {t,n:+n,killers:slots(k),victims:slots(v)}}
const TAGS=[["charm",/sponsor|parachute/i],["aggr",/hunt|stalk|chase|attack|raid|scares|steals|destroys|ambush/i],
 ["smart",/wound|first aid|medical|infection|trap|slingshot|radio|spear\.|shack|sketch/i],
 ["stealth",/hide|camoufl|bush|sneak|unnoticed|hidden/i],
 ["surv",/fish|fire|water|shelter|cave|berr|fruit|firewood|higher ground|river|food|camp/i]];
const TOGETHER=/huddle|hug|share|together|encourag|shifts|stories|sing|worship|handshake|braid|stargaze|dance|piggyback|teaches|pep talk|split their|truce|tell each other|discuss|talk about|lets|tends|patches/i;
function tagEvent(e){e.tags=TAGS.filter(([k,r])=>r.test(e.t)).map(x=>x[0]);e.together=e.n>1&&TOGETHER.test(e.t);return e}

// ---------- text ----------
const PRON={A:["he","she"],B:["him","her"],C:["his","her"],D:["himself","herself"]};
const cap=s=>s[0].toUpperCase()+s.slice(1);
function render(t,ps,esc){
  const g=i=>ps[i-1]&&ps[i-1].g===0?1:0;
  return t.replace(/\(([^()]*\/[^()]*?)(\d)\)/g,(m,forms,i)=>forms.split("/")[g(+i)])
   .replace(/\[(t|T)ype([ABCD])(\d)\]/g,(m,c,k,i)=>{const w=PRON[k][g(+i)];return c==="T"?cap(w):w})
   .replace(/\(Player(\d+)\)/g,(m,i)=>ps[i-1]?esc(ps[i-1].nick):m);
}

// ---------- helpers ----------
const BAL={vulExp:0.45,powExp:0.6,career:0.75,h:{}};
const H=t=>BAL.h[t.id]||1;
function setSkill(x){BAL.vulExp=0.9*x;BAL.powExp=1.2*x;BAL.career=1-0.5*x}
let rnd=Math.random;
function setRng(f){rnd=f||Math.random}
function getRng(){return rnd}
function seeded(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function pickW(arr,w){let s=0;const ws=arr.map(x=>{const v=Math.max(0.0001,w(x));s+=v;return v});let r=rnd()*s;for(let i=0;i<arr.length;i++){r-=ws[i];if(r<=0)return arr[i]}return arr[arr.length-1]}
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const power=t=>t.s.str*1.2+t.s.aggr*0.9+t.s.smart*0.5+1;
const vul=t=>Math.max(2,26-t.s.surv*1.0-t.s.stealth*0.6-t.s.str*0.6-t.s.smart*0.3-t.s.charm*0.4);

// ---------- game ----------
function newGame(tribs,EV){
  const T=tribs.map(t=>({...t,sig:(typeof SIGS!=="undefined"&&SIGS[t.id])||t.sig,alive:true,kills:0,bb:0,diedPhase:null,place:null,cause:null}));
  const al={},alInfo={};
  const mk=(aid,ids,why)=>{alInfo[aid]={members:ids,why,since:"the Reaping",open:true};ids.forEach(i=>al[i]=aid)};
  return {al,alInfo,alSeq:0,used:new Set(),T,EV,phase:0,day:0,log:[],deathsOrder:[],feastDone:false,arenaCount:0,over:false,winners:[],sinceDeath:0};
}
const isCareer=t=>t.d<=4;
function bonded(G,a,b){
  if(a.bond&&a.bond===b.id) return true;
  return !!(G.al&&G.al[a.id]&&G.al[a.id]===G.al[b.id]);
}
function alliesOf(G,t){const aid=G.al&&G.al[t.id];if(!aid)return [];return G.T.filter(x=>x!==t&&x.alive&&G.al[x.id]===aid)}
function breakAlliance(G,aid){const A=G.alInfo[aid]; if(!A)return; A.open=false; A.members.forEach(i=>{if(G.al[i]===aid) delete G.al[i]})}
const COOP=/together|share|shifts|hunt for other tributes|huddle|stories|discuss|sing|raid|split up|talk about|worship|handshake|braid|stargaze|dance|piggyback|teaches|pep talk|split their|lets .* into|tends to|patches|encourag|hug|practice their|build a fort|argue over whose turn|reach for the same bag|race to the feast|play rock|spend an hour arguing|hide in the same bush|climb the same tree|start a group chat/i;
const FORM=[
 [(a,b)=>a.s.smart>=8,"(Player1) finds (Player2) bleeding by the river and patches [typeB2] up. By sunset, they agree to stick together."],
 [(a,b)=>a.s.charm>=8,"(Player1) talks (Player2) into teaming up. It takes about ten seconds."],
 [(a,b)=>a.s.surv>=8,"(Player1) shows (Player2) where the clean water is. In exchange, (Player2) agrees to watch [typeC1] back."],
 [(a,b)=>a.s.str>=7,"(Player1) fights off a mutt that was about to get (Player2). They have been a team ever since."],
 [()=>true,"A storm forces (Player1) and (Player2) into the same cave. By morning, they are a team."],
 [()=>true,"(Player1) has the food. (Player2) has the weapons. The math is easy, and they shake on it."],
 [()=>true,"(Player1) and (Player2) both barely escaped the Careers. They decide to watch each other's backs."],
 [()=>true,"(Player1) spots (Player2) alone and waves a white flag made of a sock. It works. They form an alliance."],
 [()=>true,"(Player1) and (Player2) realize they have the same enemies. That's enough for an alliance."],
 [()=>true,"(Player1) and (Player2) are both out of food. They agree to hunt together, and to keep it that way."]];
const JOIN="(Player1) and (Player2) let (Player3) into their alliance after [typeA3] shares a sponsor gift with them.";
const BREAK=["After days side by side, (Player1) and (Player2) both know only one can win. They split up at dawn without a word.","(Player1) and (Player2) shake hands one last time and go separate ways. From now on, they are rivals.","(Player1) wakes up to find (Player2) already gone. The alliance is over."];
const CAREER_BREAK="With six tributes left, the Careers stop pretending. Their alliance falls apart in one tense, quiet moment.";
const married=(a,b)=>a.bond&&a.bond===b.id;
function killWeight(G,k,v){return married(k,v)?0.01:bonded(G,k,v)?0.7*Math.pow(power(k),BAL.powExp):Math.pow(power(k),BAL.powExp)/Math.sqrt(H(k))}

function runPhase(G,kind){ // kind: bloodbath | day | night | feast
  const alive=G.T.filter(t=>t.alive), lines=[];
  const pools={bloodbath:["Bloodbath Events","Fatal Bloodbath Events"],day:["Day Events","Fatal Day Events"],night:["Night Events","Fatal Night Events"],feast:["Feast Events","Fatal Feast Events"]}[kind];
  const fresh=a=>{const f=a.filter(e=>!G.used.has(e.t));return f.length?f:a};
  const normal=G.EV[pools[0]]||[], fatal=(G.EV[pools[1]]||[]).filter(e=>e.victims.length<=3);
  const bb=kind==="bloodbath", capOK=(k,n)=>!bb||(k.bb||0)+n<=2;
  let base={bloodbath:.27,day:.17,night:.14,feast:.3}[kind]+Math.min(.18,G.day*.02)+G.sinceDeath*.05;
  if(alive.length<=4) base+=.08;
  const mv=alive.reduce((s,t)=>s+vul(t),0)/alive.length;
  let unused=shuffle(alive), deaths=0;
  const use=ps=>{unused=unused.filter(u=>!ps.includes(u))};
  if(kind==="day"&&G.sponsor&&G.sponsor.day===G.day&&!G.sponsor.sent){const sp=unused.find(t=>t.id===G.sponsor.id); if(sp){G.sponsor.sent=true; const g=take(G,STORY.GIFTS,x=>x)||"a basket of bread and a full canteen";
    lines.push({t:`A silver parachute drifts down to (Player1). Inside: ${g}. The note says it's from friends watching back home.`,ps:[sp],dead:[],gift:true}); use([sp])}}
  if(!bb&&G.alInfo){
    const nAlive=alive.length;
    const C=G.alInfo.careers;
    if(C&&C.open&&nAlive<=6){const ms=alliesOf(G,G.T.find(t=>t.id===C.members.find(i=>G.T.find(x=>x.id===i).alive))||{id:"_"});breakAlliance(G,"careers");const live=G.T.filter(t=>t.alive&&C.members.includes(t.id)); if(live.length>=2) lines.push({t:CAREER_BREAK,ps:live,show:live.slice(0,4),dead:[]})}
    if(nAlive<=4) for(const aid in G.alInfo){const A=G.alInfo[aid]; if(!A.open)continue; const live=G.T.filter(t=>t.alive&&A.members.includes(t.id)&&G.al[t.id]===aid);
      const married=live.length===2&&live[0].bond===live[1].id; if(live.length<2||married) continue;
      if(nAlive<=3||rnd()<.45){breakAlliance(G,aid); const t=BREAK[Math.floor(rnd()*BREAK.length)]; if(!G.used.has(t)){G.used.add(t)} lines.push({t,ps:live.slice(0,2),dead:[]}); use(live)}}
    if((kind==="day"||kind==="night")&&nAlive>5&&rnd()<.4){
      const free=unused.filter(t=>!G.al[t.id]);
      if(free.length>=2){ const a=free[Math.floor(rnd()*free.length)], b=pickW(free.filter(x=>x!==a),x=>1+(G.met&&G.met[[a.id,x.id].sort().join("|")]?3:0));
        const opts=FORM.filter(([f])=>f(a,b)).map(x=>x[1]).filter(x=>!G.used.has(x)); if(b&&opts.length){const t=opts[Math.floor(rnd()*opts.length)];G.used.add(t);
          const aid="a"+(++G.alSeq); G.alInfo[aid]={members:[a.id,b.id],why:t,since:G.day,open:true}; G.al[a.id]=aid; G.al[b.id]=aid; G.everAllied=G.everAllied||{}; G.everAllied[[a.id,b.id].sort().join("|")]=1; lines.push({t,ps:[a,b],dead:[]}); use([a,b])}}
      else { // someone free joins a 2-person alliance
        const f=free[0]; const aid=Object.keys(G.alInfo).find(k=>G.alInfo[k].open&&k!=="careers"&&G.T.filter(t=>t.alive&&G.al[t.id]===k).length===2&&!G.T.some(t=>t.alive&&G.al[t.id]===k&&t.bond));
        if(f&&aid&&rnd()<.5&&!G.used.has(JOIN+aid)){const live=G.T.filter(t=>t.alive&&G.al[t.id]===aid); if(live.every(x=>unused.includes(x))){G.used.add(JOIN+aid);G.al[f.id]=aid;G.alInfo[aid].members.push(f.id);G.everAllied=G.everAllied||{};live.forEach(x=>G.everAllied[[x.id,f.id].sort().join("|")]=1);lines.push({t:JOIN,ps:[...live,f],dead:[]});use([...live,f])}}
      }
    }
  }
  while(unused.length){
    const p=unused[0], others=unused.slice(1);
    const aliveNow=G.T.filter(t=>t.alive).length;
    let done=false;
    if(aliveNow>2 && !(bb&&deaths>=2) && rnd()<base*Math.pow(vul(p)/mv,BAL.vulExp)*(kind==="bloodbath"&&isCareer(p)?BAL.career:1)*H(p)*(G.sponsor&&G.sponsor.id===p.id&&G.sponsor.day===G.day?0.45:1)){
      for(let tries=0;tries<25&&!done;tries++){
        const acc=Math.max(0.05,(aliveNow-3)/12);
        const ev=pickW(fresh(fatal.filter(e=>e.n<=1+others.length)),e=>e.killers.length?1:acc*0.55*(12-p.s.surv)/6);
        if(!ev) break;
        const ps=new Array(ev.n); const vslot=ev.victims[0]; ps[vslot-1]=p;
        let pool=others.slice(), ok=true;
        const trait=others.filter(o=>bonded(G,o,p)&&!married(o,p)), forceB=trait.length&&ev.killers.length===1&&rnd()<(aliveNow<=6?0.4:0.18);
        for(let i=1;i<=ev.n;i++){ if(ps[i-1]) continue;
          let c;
          if(forceB&&ev.killers.includes(i)) c=pickW(trait.filter(x=>pool.includes(x)),k=>Math.pow(power(k),BAL.powExp))||null;
          else if(ev.killers.includes(i)) c=pickW(pool,k=>capOK(k,ev.victims.length/ev.killers.length)?killWeight(G,k,p)*(k.sig&&k.sig.wre.test(ev.t)?3:1)*(G.rival&&G.rival[[k.id,p.id].sort().join("|")]?3:1):0.00001);
          else if(ev.victims.includes(i)) c=pickW(pool,v=>vul(v)*(ev.killers[0]&&ps[ev.killers[0]-1]&&bonded(G,ps[ev.killers[0]-1],v)?.02:1));
          else c=pool[Math.floor(rnd()*pool.length)];
          if(!c){ok=false;break} ps[i-1]=c; pool=pool.filter(x=>x!==c);
        }
        if(!ok) continue;
        const victims=ev.victims.map(i=>ps[i-1]), killers=ev.killers.map(i=>ps[i-1]);
        if(victims.length>=G.T.filter(t=>t.alive).length-1) continue;
        const betray=killers.some(k=>victims.some(v=>bonded(G,k,v)));
        if(betray&&(killers.some(k=>victims.some(v=>married(k,v)))||(!forceB&&rnd()>(aliveNow<=6?0.7:0.35)))) continue;
        if(killers.length>1&&!killers.every(k=>bonded(G,killers[0],k))) continue;
        if(killers.some(k=>!capOK(k,victims.length/killers.length))) continue;
        if(bb&&deaths+victims.length>2) continue;
        if(bb) killers.forEach(k=>k.bb=(k.bb||0)+victims.length/killers.length);
        G.used.add(ev.t);
        victims.forEach(v=>{v.alive=false;v.diedPhase=G.log.length;v.cause={t:ev.t,ps};G.deathsOrder.push(v)});
        killers.forEach(k=>k.kills+=victims.length/killers.length);
        const ln={t:ev.t,ps,dead:victims.map(v=>v.id)}; if(killers.length&&!killers.includes(victims[0])) ln.pre=cutscene(G,killers[0],victims[0],victims.length/killers.length,/laughs so hard|warm cave/i.test(ev.t),false,betray,{kind,ev:ev.t,rival:!!(G.rival&&G.rival[[killers[0].id,victims[0].id].sort().join("|")])}); if(betray){const aid=G.al[victims[0].id]; if(aid) breakAlliance(G,aid)} lines.push(ln); deaths+=victims.length; use(ps); done=true;
      }
    }
    if(!done&&!bb&&kind!=="feast"&&p.sig){
      const left=p.sig.day.filter(x=>!G.used.has(x));
      if(left.length&&rnd()<0.2){const x=left[Math.floor(rnd()*left.length)];G.used.add(x);lines.push({t:x.replace(/\{A\}/g,"(Player1)"),ps:[p],dead:[]});use([p]);done=true}
    }
    if(!done&&!bb&&others.length&&aliveNow>2&&rnd()<0.11){
      const v=pickW(others.filter(o=>!bonded(G,p,o)),o=>G.rival&&G.rival[[p.id,o.id].sort().join("|")]?4:1)||null;
      if(v&&!bonded(G,p,v)){
        const fileF=normal.filter(e=>e.n===2&&/attack.*escape|defeat.*spare|scare.*(off|away)|fight for a bag|chase|diverts|stalk|fight over raw meat/i.test(e.t)&&!G.used.has(e.t)).map(e=>e.t), esc=STORY.ESCAPE.filter(x=>!G.used.has(x));
        const all=esc.concat(fileF); if(all.length){ const out=all[Math.floor(rnd()*all.length)]; G.used.add(out);
          const rk=[p.id,v.id].sort().join("|"); const pre=cutscene(G,p,v,0,false,true,false,{kind,rival:!!(G.rival&&G.rival[rk])}); lines.push({t:out,ps:[p,v],dead:[],pre}); G.rival=G.rival||{}; G.rival[rk]=(G.rival[rk]||0)+1; G.met=G.met||{}; use([p,v]); done=true }
      }
    }
    if(!done){
      const needOthers=/other tributes|tributes still alive|raid .*camp|overhears/i;
      const myAllies=others.filter(o=>bonded(G,p,o));
      const isCoop=ev=>ev.n>1&&(ev.together||COOP.test(ev.t));
      const okEv=ev=>ev.n<=1+others.length&&!(needOthers.test(ev.t)&&ev.n>=aliveNow)&&(bb||!isCoop(ev)||myAllies.length>=ev.n-1);
      const ev=pickW(fresh(normal.filter(okEv)),e=>{
        let w=1; for(const k of e.tags) w*=0.5+p.s[k]/7;
        if(isCoop(e)&&!bb) w*=1.8;
        return w});
      const ps=[p]; let pool=(!bb&&isCoop(ev))?myAllies.slice():others.slice();
      for(let i=2;i<=ev.n;i++){
        const c=pool[Math.floor(rnd()*pool.length)];
        ps.push(c); pool=pool.filter(x=>x!==c);
      }
      G.used.add(ev.t); if(ps.length>1){G.met=G.met||{};for(const x of ps)for(const y of ps)if(x!==y)G.met[[x.id,y.id].sort().join("|")]=1} lines.push({t:ev.t,ps,dead:[]}); use(ps);
    }
  }
  G.sinceDeath=deaths?0:G.sinceDeath+1;
  return {lines,deaths};
}
const ARENA_KEYS=[["wolf",/wolf/i],["acid",/acid/i],["smoke",/smoke/i],["hurricane",/hurricane/i],["tracker",/tracker/i],["tsunami",/tsunami/i],["fire",/fire spreads/i],["border",/border/i],["monkey",/monkey/i],["squirrel",/squirrel/i],["volcano",/volcano/i],["dark",/pitch black/i],["hallucinate",/hallucinat/i]];
function runArena(G){
  const pool=G.EV.arena.filter(a=>!G.used.has("arena:"+a.name)), a=(pool.length?pool:G.EV.arena)[Math.floor(rnd()*(pool.length||G.EV.arena.length))]; G.used.add("arena:"+a.name);
  const kk=ARENA_KEYS.find(([k,r])=>r.test(a.name)), D=(kk&&STORY.ARENA[kk[0]])||{intro:[a.name],surv:[],doom:[]};
  const lines=D.intro.map(t=>({t,ps:[],show:[],dead:[]})), body=[], survivors=[];
  let unused=shuffle(G.T.filter(t=>t.alive));
  while(unused.length){
    const p=unused[0], aliveNow=G.T.filter(t=>t.alive).length;
    const dieP=Math.min(.8,(.42-(p.s.surv-5)*.02-(p.s.smart-5)*.008)*H(p)*(G.sponsor&&G.sponsor.id===p.id&&G.sponsor.day===G.day?0.45:1));
    let done=false;
    if(aliveNow>2&&rnd()<dieP){
      const ev=pickW(a.fatal.filter(e=>e.n<=unused.length&&!G.used.has(e.t)),()=>1);
      if(ev){
        const ps=new Array(ev.n); ps[ev.victims[0]-1]=p; let pool2=unused.slice(1);
        for(let i=1;i<=ev.n;i++){ if(ps[i-1]) continue; const c=ev.killers.includes(i)?pickW(pool2,k=>killWeight(G,k,p)):pickW(pool2,vul); ps[i-1]=c; pool2=pool2.filter(x=>x!==c)}
        const victims=ev.victims.map(i=>ps[i-1]),killers=ev.killers.map(i=>ps[i-1]);
        if(victims.every(Boolean)&&killers.every(Boolean)&&victims.length<G.T.filter(t=>t.alive).length-1&&!killers.some(k=>victims.some(v=>bonded(G,k,v)))){
          victims.forEach(v=>{v.alive=false;v.diedPhase=G.log.length;v.cause={t:ev.t,ps};G.deathsOrder.push(v)});
          killers.forEach(k=>k.kills+=victims.length/killers.length);
          G.used.add(ev.t);
          const pre=[]; const dm=take(G,D.doom,x=>x); if(dm) pre.push({t:dm,ps:[victims[0]]});
          if(killers.length){const k=killers[0],v=victims[0]; const tq=(k.sig&&take(G,k.sig.taunts,x=>k.id+x))||take(G,STORY.TAUNT,x=>x); if(tq) pre.push({t:k.sig&&k.sig.taunts.includes(tq)?sigLine(tq):tq,ps:[k,v],show:[k]})}
          body.push({t:ev.t,ps,dead:victims.map(v=>v.id),pre}); unused=unused.filter(u=>!ps.includes(u)); done=true;
        }
      }
    }
    if(!done){ survivors.push(p); unused=unused.slice(1) }
  }
  // featured survivals: best survivors first
  const feat=survivors.slice().sort((x,y)=>(y.s.surv+y.s.smart+rnd()*6)-(x.s.surv+x.s.smart+rnd()*6)).slice(0,Math.min(4,survivors.length));
  for(const p of feat){ const t=take(G,D.surv,x=>x)||take(G,STORY.GENSURV,x=>x); if(t) body.push({t,ps:[p],dead:[]}); else body.push({t:"(Player1) survives.",ps:[p],dead:[]}) }
  const rest=survivors.filter(p=>!feat.includes(p));
  const out=shuffle(body);
  if(rest.length===1) out.push({t:take(G,STORY.GENSURV,x=>x)||"(Player1) survives.",ps:rest,dead:[]});
  else if(rest.length>1){const names=rest.map((p,i)=>`(Player${i+1})`); out.push({t:names.slice(0,-1).join(", ")+" and "+names[names.length-1]+" ride it out somewhere safe.",ps:rest,show:rest.slice(0,5),dead:[]})}
  return {name:a.name,lines:lines.concat(out)};
}
const SETUP=[
 [(k,v)=>k.s.aggr>=7,"(Player1) has been hunting (Player2) since sunrise."],
 [(k,v)=>k.s.aggr>=6,"(Player1) picks up (Player2)'s trail and grins."],
 [(k,v)=>v.s.stealth>=8,"(Player2) is perfectly hidden. Then (Player2) sneezes."],
 [(k,v)=>k.s.stealth>=7,"(Player1) watches (Player2) from the treeline for an hour before making a move."],
 [(k,v)=>v.s.charm>=9,"(Player2) spots (Player1) and tries to talk it out."],
 [(k,v)=>k.s.smart>=8,"(Player1) has been studying (Player2)'s routine for two days."],
 [(k,v)=>v.s.surv>=8,"(Player2) has survived everything so far. (Player1) has a plan for that."],
 [()=>true,"(Player1) and (Player2) stumble into each other at the stream. Both freeze."],
 [()=>true,"(Player2) hears a twig snap. It's (Player1)."],
 [()=>true,"(Player1) and (Player2) reach for the same canteen at the same time."],
 [()=>true,"(Player2) turns a corner and walks straight into (Player1)."],
 [()=>true,"(Player1) spots smoke from (Player2)'s campfire and follows it."],
 [()=>true,"(Player2) is filling a canteen when a shadow falls across the water. It's (Player1)."],
 [()=>true,"(Player1) and (Player2) both go for the last apple on the tree."],
 [()=>true,"Rain pours down as (Player1) closes in on (Player2)."],
 [()=>true,"(Player2) wakes up to find (Player1) sitting by the fire."],
 [()=>true,"(Player1) and (Player2) lock eyes across a clearing. Neither blinks."],
 [()=>true,"(Player2) is fishing when (Player1) steps out of the trees."],
 [()=>true,"(Player1) follows (Player2)'s footprints through the mud."],
 [()=>true,"(Player2) is asleep when (Player1) finds the camp."],
 [()=>true,"(Player1) and (Player2) both hear the same twig snap, then see each other."],
 [()=>true,"(Player2) is climbing down a tree when (Player1) shows up at the bottom."],
 [()=>true,"Fog rolls in. When it clears, (Player1) and (Player2) are face to face."],
 [()=>true,"(Player1) catches (Player2) raiding [typeC1] stash."],
 [()=>true,"(Player2) turns around to find (Player1) already there."],
 [()=>true,"(Player1) and (Player2) both dive for the same sponsor parachute."],
 [()=>true,"(Player2) is washing up at the river when (Player1) appears on the far bank."]];
const SESS=new Set();
function take(G,arr,txt,w){let f=arr.filter(x=>!G.used.has(txt(x))&&!SESS.has(txt(x)));if(!f.length)f=arr.filter(x=>!G.used.has(txt(x)));if(!f.length)return null;
  const x=w?pickW(f,w):f[Math.floor(rnd()*f.length)];G.used.add(txt(x));if(!BAL.fast)SESS.add(txt(x));return x}
const tk=(G,arr)=>take(G,arr,x=>typeof x==="string"?x:JSON.stringify(x));
function cutscene(G,k,v,cur=0,light=false,survive=false,betray=false,ctx={}){
  if(BAL.fast) return [];
  const S=STORY, pre=[], key=[k.id,v.id].sort().join("|"), prior=Math.round(k.kills-cur), id=x=>x;
  let first=null;
  if(betray) first=take(G,S.BETRAY,id);
  if(!first&&ctx.rival) first=take(G,S.RIVAL,id);
  if(!first&&G.met&&G.met[key]) first=take(G,S.CALLBACK,id);
  if(!first&&prior>=2&&rnd()<.5){const sl=`${k.id}-streak-${prior}`; if(!G.used.has(sl)){G.used.add(sl);first=`(Player1) is on a ${prior}-kill streak, and (Player2) knows it.`}}
  const K=STORY.CTX, kind=ctx.kind||"day", place=x=>!(kind==="bloodbath"||kind==="feast")||!K.placey.test(x);
  if(!first&&K.setup[kind]) first=take(G,K.setup[kind],id);
  if(!first&&kind!=="bloodbath"&&kind!=="feast"){const ok=SETUP.filter(([f])=>f(k,v)).map(x=>x[1]).filter(x=>kind!=="night"||!/canteen|apple|fishing|washing/.test(x)); first=take(G,ok,id)||take(G,SETUP.map(x=>x[1]),id)}
  if(first) pre.push({t:first,ps:[k,v]});
  const tq=(k.sig&&take(G,k.sig.taunts,x=>k.id+x)); if(tq) pre.push({t:sigLine(tq),ps:[k,v],show:[k]}); else {const g=take(G,S.TAUNT,id); if(g) pre.push({t:g,ps:[k,v],show:[k]})}
  const br=betray&&take(G,S.BETRAY_REPLY,id);
  const usePlea=!br&&!survive&&v.sig&&!G.used.has(v.id+v.sig.plea)&&rnd()<.5;
  if(usePlea){G.used.add(v.id+v.sig.plea);pre.push({t:sigLine(v.sig.plea),ps:[v,k],show:[v]})}
  else {const r=br||take(G,S.REPLY,id); if(r) pre.push({t:r,ps:[k,v],show:[v]})}
  if(light) return pre;
  const W=ctx.ev?K.weapons.find(w=>w.re.test(plain(ctx.ev))):null;
  let a=W&&take(G,W.atk,x=>x); if(!a&&kind==="bloodbath") a=take(G,K.bbAtk,x=>x);
  if(!a){const g=take(G,S.ATTACK.filter(x=>place(x[1])),x=>x[1],x=>x[0]&&k.s[x[0]]>=7?4:1); a=g&&g[1]}
  if(a) pre.push({t:a,ps:[k,v]});
  let c=W&&take(G,W.ctr,x=>x); if(!c&&kind==="bloodbath") c=take(G,K.bbCtr,x=>x);
  if(!c&&!(W&&/poison|trap|explosive/i.test(W.re.source))){const g=take(G,S.COUNTER.filter(x=>place(x[1])),x=>x[1],x=>x[0]&&v.s[x[0]]>=7?4:1); c=g&&g[1]}
  if(c) pre.push({t:c,ps:[k,v]});
  if(ctx.rival){const x=take(G,S.RIVAL_BEAT,id); if(x) pre.push({t:x,ps:[k,v]})}
  return pre;
}
const FIN_SCENES=[
 {open:"The Gamemakers flood the arena. Only the Cornucopia stays dry, and both of them know it.",env:"Black water surges around the Cornucopia. Every step now could be the last one."},
 {open:"A wall of fire sweeps through the forest, herding the last two tributes toward the Cornucopia.",env:"Flames climb the Cornucopia behind them. The air shimmers with heat."},
 {open:"The volcano at the center of the arena wakes up. Rivers of lava split the ground, and only one path leads to the Cornucopia.",env:"The ground cracks open. Lava spills between them, glowing orange."},
 {open:"The arena's walls begin to close in. There is nowhere left to hide.",env:"The walls grind closer. The arena is now barely bigger than a field."},
 {open:"The sky turns blood red. Every speaker in the arena plays the anthem, louder than ever.",env:"Thunder rolls across the red sky. The anthem swells."},
 {open:"A thick fog rolls over the arena, and the Gamemakers light a single path straight to the Cornucopia.",env:"The fog closes in until there is nothing in the world but the two of them."},
 {open:"Night falls early. A ring of torches flares to life around the Cornucopia, and nothing else in the arena is lit.",env:"The torches gutter in the wind. Shadows jump across the Cornucopia."}];
const FIN_ARRIVE1=["(Player1) reaches the Cornucopia first and waits in the shadows.","(Player1) gets there first and climbs onto the Cornucopia to watch.","(Player1) arrives first, sits on an empty crate and waits."];
const FIN_TALK={
 allies:[['(Player2): "We were allies. You were supposed to stand with me."','(Player1): "I did. For as long as I could."','(Player2): "That was never loyalty. That was strategy."','(Player1): "In here, there was never a difference."'],
  ['(Player1): "We watched each other\'s backs for days."','(Player2): "And now you want mine."','(Player1): "I want to go home."','(Player2): "So do I. That\'s the problem."'],
  ['(Player2): "Remember the first night? You said we\'d figure it out together."','(Player1): "We did. This is how it ends."','(Player2): "Then I\'m done being your ally."','(Player1): "You were done the moment we got here."']],
 rivals:[['(Player1): "Every time we\'ve fought, one of us ran."','(Player2): "Not tonight."','(Player1): "Not tonight."'],
  ['(Player2): "You should have finished this the first time."','(Player1): "I\'m finishing it now."','(Player2): "Then come and prove it."'],
  ['(Player1): "I knew it would be you."','(Player2): "It was always going to be me."','(Player1): "Then let\'s settle it."']],
 any:[['(Player1): "You don\'t have to do this."','(Player2): "Neither do you. And yet here we are."','(Player1): "Then I\'m sorry."','(Player2): "Don\'t be. Just make it count."'],
  ['(Player2): "I watched you become this, one day at a time."','(Player1): "I became what the arena needed."','(Player2): "No. You became exactly what the Capitol wanted."','(Player1): "Then let\'s give them their ending."'],
  ['(Player1): "Walk away. Please."','(Player2): "There is no walking away from this."','(Player1): "I don\'t want to fight you."','(Player2): "Then you\'ve already lost."'],
  ['(Player2): "Seventeen of us came in."','(Player1): "And one walks out."','(Player2): "It won\'t be you."','(Player1): "We\'ll see."'],
  ['(Player1): "Do you hear that? The whole Capitol is holding its breath."','(Player2): "Let them hold it."','(Player1): "Ready?"','(Player2): "I\'ve been ready since the Reaping."'],
  ['(Player2): "Whatever happens, tell my family I fought."','(Player1): "Tell them yourself."','(Player2): "That\'s the plan."']]};
const FIN_CLASH=["Their weapons meet with a crack that echoes across the arena.","They circle each other, neither willing to make the first mistake.","For a long moment, neither of them moves. Then both do.","The Capitol goes silent as they finally collide.","Every camera in the arena turns toward the Cornucopia."];
const FIN_LOCK=["Their weapons lock. Neither gives an inch.","They trade blow after blow, faster than the cameras can follow.","They crash to the ground, roll apart and are back on their feet in a second.","Both of them are bleeding now. Neither of them cares.","They break apart, gasping, and come together again."];
const FIN_HURT=["(Player2) is hurt, but still standing.","(Player2) staggers. The crowd in the Capitol roars.","(Player2) goes down hard, then drags [typeD2] back up.","(Player2) takes the hit and stumbles into the Cornucopia's wall.","(Player2) falls to one knee, then forces [typeD2] up."];
const FIN_WIN={
 smart:[["(Player1) has been steering this fight from the start. Every step back was bait.","(Player2) realizes too late that [typeA2] is standing exactly where (Player1) wanted [typeB2]."],["(Player1) counts (Player2)'s steps. Left, left, right. Again.","On the third right, (Player1) is already waiting."],["(Player1) gives up ground on purpose, inch by inch.","By the time (Player2) notices, there's nowhere left to go."]],
 str:[["(Player1) takes the hit, plants [typeC1] feet and pushes forward anyway.","(Player1) overpowers (Player2), driving [typeB2] back against the Cornucopia."],["(Player1) grabs (Player2)'s weapon with bare hands and rips it away.","(Player2) has nothing left to block with."],["(Player1) lifts (Player2) off the ground and throws [typeB2] down hard.","(Player2) doesn't get up quickly enough."]],
 stealth:[["(Player1) slips out of sight in the smoke and chaos.","(Player2) spins, searching. (Player1) is already behind [typeB2]."],["(Player1) steps into the shadow of the Cornucopia and simply disappears.","(Player2) calls out. The answer comes from right beside [typeB2]."],["(Player1) lets (Player2) lose track of [typeB1] on purpose.","When (Player1) reappears, it's too late to turn."]],
 surv:[["(Player1) refuses to tire. Minutes pass, then more.","(Player2)'s strength gives out first. (Player1)'s never does."],["(Player1) has survived worse than this, and it shows.","(Player2)'s swings get slower. (Player1)'s don't."],["(Player1) keeps [typeC1] breathing steady while (Player2) gasps.","The longer it goes, the more it belongs to (Player1)."]],
 charm:[["(Player1) speaks, voice steady, and for one second (Player2) listens.","That second is all (Player1) needs."],["(Player1) smiles. It throws (Player2) completely off balance.","(Player2) hesitates, and that's the end of it."],["(Player1) turns to the cameras and the whole Capitol cheers.","The noise rattles (Player2) for just a moment too long."]],
 aggr:[["(Player1) attacks without pause, blow after blow after blow.","(Player2) can't find a single moment to breathe."],["(Player1) roars and charges straight through (Player2)'s guard.","There's no defense against that kind of fury."],["(Player1) never takes a step back. Not once.","(Player2) runs out of room, and out of time."]]};
const FIN_TRY={
 smart:["(Player2) springs one last trick. (Player1) saw it coming.","(Player2) tries one final plan. It's a good one, just not good enough.","(Player2) fakes an injury, waiting for an opening that never comes."],
 str:["(Player2) charges with everything [typeA2] has left.","(Player2) throws one massive swing that could end it all.","(Player2) tries to overpower (Player1) one last time."],
 stealth:["(Player2) vanishes one final time, but (Player1) hears [typeB2] move.","(Player2) slips into the shadows for a last ambush.","(Player2) circles silently, looking for one last blind spot."],
 surv:["(Player2) tries to outlast (Player1) one more time, but [typeC2] legs are shaking.","(Player2) digs deep for one more round.","(Player2) keeps getting back up, slower every time."],
 charm:['(Player2): "Wait. There has to be another way—"','(Player2) turns to the cameras and asks the Capitol to stop this.','(Player2): "We could both walk out. Just say the word."'],
 aggr:["(Player2) lunges in a furious, reckless attack.","(Player2) screams and throws everything into one last assault.","(Player2) swings wild, out of patience and out of time."]};
const FIN_AFTER=["(Player1) stands alone at the Cornucopia. For a long moment, [typeA1] doesn't move.","(Player1) drops to [typeC1] knees in the silence. The Capitol erupts.","The arena goes quiet. (Player1) looks up at the cameras, and doesn't smile.","(Player1) lets [typeC1] weapon fall and stares at the sky.","Somewhere far away, District (Player1D) is screaming (Player1)'s name."];
const topStat=t=>["smart","str","stealth","surv","charm","aggr"].map(k=>[k,t.s[k]+rnd()*1.5]).sort((x,y)=>y[1]-x[1])[0][0];
function sigLine(x,a,b){return x.replace(/\{A\}/g,"(Player1)").replace(/\{B\}/g,"(Player2)").replace(/\{B_he\}/g,"[typeA2]").replace(/\{B_him\}/g,"[typeB2]").replace(/\{B_his\}/g,"[typeC2]")}
const sigArr=x=>Array.isArray(x)?x:[x];
function finale(G){
  const [a,b]=shuffle(G.T.filter(t=>t.alive)), L=[], say=(t,ps,dead=[],show)=>L.push(show?{t,ps,dead,show}:{t,ps,dead});
  const sc=t=>(power(t)+t.s.surv*0.6+t.s.smart*0.5+(t.s.charm>=9?2:0))/H(t);
  const e=3*(BAL.powExp/1.2), pA=Math.pow(sc(a),e)/(Math.pow(sc(a),e)+Math.pow(sc(b),e));
  const SC=tk(G,FIN_SCENES);
  say(SC.open,[a,b],[],[]);
  const [first,second]=(a.s.stealth+a.s.surv+rnd()*6)>(b.s.stealth+b.s.surv+rnd()*6)?[a,b]:[b,a];
  say(tk(G,FIN_ARRIVE1),[first,second],[],[first]);
  const k=Math.round(second.kills);
  say(k?`(Player1) steps into the open with ${k} kill${k>1?"s":""} behind [typeB1].`:"(Player1) steps into the open, still without a single kill.",[second,first],[],[second]);
  for(const t of [a,b]){ const partner=G.T.find(x=>x.id!==t.id&&!x.alive&&(t.bond===x.id||x.d===t.d));
    if(partner){const ti=(G.log[partner.diedPhase]&&G.log[partner.diedPhase].title)||""; const when=/^(Day|Night)/.test(ti)?ti:ti==="Arena Event"?"the arena disaster":ti?ti.replace("The ","the "):"the Games"; say(`(Player1) thinks of (Player2), lost during ${when}.`,[t,partner])} }
  const key=[a.id,b.id].sort().join("|"), hist=(G.everAllied&&G.everAllied[key])?"allies":(G.rival&&G.rival[key])?"rivals":"any";
  const set=tk(G,FIN_TALK[hist])||tk(G,FIN_TALK.any);
  set.forEach(x=>say(x,[a,b],[],[x.startsWith("(Player1)")?a:b]));
  say(tk(G,FIN_CLASH),[a,b]);
  let lead=0; const order=(a.s.aggr+rnd()*4)>(b.s.aggr+rnd()*4)?[a,b]:[b,a];
  for(let r=0;r<2;r++){ const at=order[r], df=order[1-r], hit=rnd()<(at===a?pA:1-pA);
    say(sigLine(take(G,sigArr(at.sig.atk),x=>at.id+x)||sigArr(at.sig.atk)[0]),[at,df]);
    if(hit){lead+=at===a?1:-1; say(tk(G,FIN_HURT),[at,df])}
    else {lead+=at===a?-1:1; say(sigLine(take(G,sigArr(df.sig.edge),x=>df.id+x)||sigArr(df.sig.edge)[0]),[df,at])}
    if(r===0) say(tk(G,FIN_LOCK),[a,b]);
  }
  const win=rnd()<Math.min(.95,Math.max(.05,pA+lead*.12))?a:b, lose=win===a?b:a;
  say(SC.env,[win,lose],[],[]);
  const ls=topStat(lose), ws=topStat(win);
  say(tk(G,FIN_TRY[ls]),[win,lose],[],[lose]);
  tk(G,FIN_WIN[ws]).forEach(x=>say(x,[win,lose]));
  const finL=sigLine(take(G,sigArr(win.sig.fin),x=>win.id+x)||sigArr(win.sig.fin)[0]);
  say(finL,[win,lose],[lose.id]);
  say(tk(G,FIN_AFTER).replace("(Player1D)",String(win.d)),[win],[],[win]);
  lose.alive=false; lose.diedPhase=G.log.length; lose.cause={t:finL,ps:[win,lose]}; G.deathsOrder.push(lose); win.kills+=1;
  return L;
}
// produce the next screen; returns {type,title,desc,lines|dead|...}
function step(G){
  const alive=()=>G.T.filter(t=>t.alive);
  if(G.over&&!G.pending) return null;
  const S=G.phase; let scr;
  const check=()=>{const a=alive(); if(a.length<=1){G.over=true;G.winners=a;}};
  if(G.pending){ scr=G.pending; G.pending=null; }
  else if(S===0){ const r=runPhase(G,"bloodbath"); scr={type:"phase",title:"The Bloodbath",desc:"As the tributes stand on their podiums, the horn sounds.",lines:r.lines}; G.phase=1; G.day=1; G.queue="fallen-day" }
  else if(G.queue==="fallen-day"||G.queue==="fallen-night"){
    const dead=G.T.filter(t=>!t.alive&&t.diedPhase!==null&&t.diedPhase>=G.lastFallen);
    G.lastFallen=G.log.length+1;
    scr={type:"fallen",title:"Fallen Tributes",dead};
    check();
    if(!G.over&&alive().length===2){const [a,b]=alive(); if(bonded(G,a,b)&&G.EV.endgame&&G.EV.endgame[0]&&!G.endTried){G.endTried=true;
      const e=G.EV.endgame[0], win=rnd()<e.pct;
      G.pending={type:"phase",title:"Endgame",desc:"Two tributes remain, and they will not fight each other.",lines:[{t:e.t.replace("[Players]",`(Player1) and (Player2)`)+" "+(win?e.win:"The Gamemakers refuse. The Games go on."),ps:[a,b],dead:[]}]};
      if(win){G.over=true;G.winners=[a,b]}}}
    G.queue=G.queue==="fallen-day"?"night":"day";
    if(!G.over&&alive().length===2&&(!G.pending||!G.winners.length)) G.queue="finale";
  }
  else if(G.queue==="night"){ const r=runPhase(G,"night"); scr={type:"phase",title:`Night ${G.day}`,lines:r.lines}; G.queue="arena?" }
  else if(G.queue==="arena?"){
    if(G.day>=3&&G.arenaCount<2&&alive().length>3&&rnd()<.4){G.arenaCount++;const r=runArena(G);scr={type:"phase",title:"Arena Event",lines:r.lines};G.queue="fallen-night"}
    else {G.queue="fallen-night"; return step(G)}
  }
  else if(G.queue==="day"){
    G.day++;
    if(!G.feastDone&&G.day>=4&&alive().length>3&&rnd()<.6){G.feastDone=true;const r=runPhase(G,"feast");scr={type:"phase",title:"The Feast",desc:"The Cornucopia is replenished with food, supplies, weapons, and memoirs from the tributes' families.",lines:r.lines};G.queue="day2"}
    else {const r=runPhase(G,"day"); scr={type:"phase",title:`Day ${G.day}`,lines:r.lines}; G.queue="fallen-day"}
  }
  else if(G.queue==="finale"){ const lines=finale(G); scr={type:"phase",title:"The Finale",desc:"Two tributes remain.",lines,finale:true}; G.queue="fallen-night" }
  else if(G.queue==="day2"){const r=runPhase(G,"day"); scr={type:"phase",title:`Day ${G.day}`,lines:r.lines}; G.queue="fallen-day"}
  G.log.push(scr);
  if(G.over&&!G.winnerShown){ /* winner screen comes next call */ }
  return scr;
}
function placements(G){
  const n=G.T.length, order=G.deathsOrder;
  const res=G.T.map(t=>{let place; if(G.winners.includes(t)) place=1; else {const i=order.indexOf(t); place=n-i}; return {t,place}});
  return res.sort((a,b)=>a.place-b.place);
}
function* calibrateGen(tribs,EV,lo=6.0,hi=9.0,N=800,iters=22){
  BAL.h={}; tribs.forEach(t=>BAL.h[t.id]=1); BAL.fast=true; let best=null,bestErr=1e9,bestP={};
  for(let it=0;it<iters;it++){
    const w={}; tribs.forEach(t=>w[t.id]=0);
    for(let i=0;i<N;i++){const g=simulateFull(tribs,EV); g.winners.forEach(x=>w[x.id]+=1/g.winners.length)}
    let err=0; const p={};
    for(const t of tribs){ const v=100*w[t.id]/N; p[t.id]=v; err+=Math.max(0,v-hi)+Math.max(0,lo-v) }
    if(err<bestErr){bestErr=err;best={...BAL.h};bestP=p}
    yield it/iters;
    if(err===0) break;
    const step=it<8?0.35:0.2;
    for(const t of tribs){ const v=p[t.id], tg=Math.min(hi-0.8,Math.max(lo+0.8,v));
      if(v>hi||v<lo) BAL.h[t.id]=Math.min(8,Math.max(0.12,BAL.h[t.id]*Math.pow(Math.max(v,0.3)/tg,step))) }
    const gm=Math.exp(tribs.reduce((a,t)=>a+Math.log(BAL.h[t.id]),0)/tribs.length); tribs.forEach(t=>BAL.h[t.id]/=gm);
  }
  BAL.h=best; BAL.fast=false; return bestP;
}
function calibrate(tribs,EV){const g=calibrateGen(tribs,EV);let r;while(!(r=g.next()).done);return r.value}
function simulateFull(tribs,EV){
  const G=newGame(tribs,EV); G.lastFallen=0; let guard=0;
  while(!G.over&&guard++<300) step(G);
  return G;
}
if(typeof module!=="undefined"&&module.exports) module.exports={setRng,getRng,seeded,alliesOf,BAL,setSkill,calibrate,calibrateGen,parseEvents,render,newGame,step,simulateFull,placements,power,vul};
