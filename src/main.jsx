import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { GlassStage, GlassContainer, GlassTabBar, GlassSurface, GlassButton, GlassOrb, GlassScrollEdge } from '@pavlonekrasov/liquid-glass-web'
import '@pavlonekrasov/liquid-glass-web/styles.css'
import SUBJECTS from './data.json'
import './styles.css'

const ICONS = { fr:'🇫🇷', ma:'🧮', hg:'🌍', an:'🇬🇧', es:'🇪🇸', ed:'⚖️', ps:'🚑', aa:'🎨', ag:'💼' }
const LEVELS = [[0,'Curieux'],[100,'Apprenti'],[250,'Motivé'],[500,'Régulier'],[900,'Solide'],[1400,'Confirmé'],[2000,'Expert'],[2800,'Redoutable'],[3800,'Maître'],[5000,'Légende du Bac']]
const day = (o=0)=>{ const d=new Date(); d.setDate(d.getDate()-o); return d.toDateString() }
const dateKey = (d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')
const addDaysKey = n => { const d=new Date(); d.setDate(d.getDate()+n); return dateKey(d) }
const fmtDate = k => { if(!k) return ''; const [y,m,d]=k.split('-').map(Number)
  return new Date(y,m-1,d).toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'}) }
const mondayOf = (base=new Date()) => { const d=new Date(base); d.setDate(d.getDate()-((d.getDay()+6)%7)); return d }
const weekKey = () => dateKey(mondayOf())
const fresh = () => ({ xp:0, streak:0, bestStreak:0, last:null, done:{}, cur:'an', les:{}, light:false,
  contrast:false, bigText:false, errors:{}, daily:{}, days:{}, perfect:{}, cards:{}, mastery:{},
  boss:{}, activity:{}, weekly:null, missionClaims:{}, stats:{good:0,bad:0,reviews:0} })
const MISSIONS = [
  {id:'xp', icon:'⚡', label:'Gagner 150 XP', key:'xp', target:150, reward:20},
  {id:'good', icon:'🎯', label:'Réussir 30 questions', key:'good', target:30, reward:20},
  {id:'lessons', icon:'📚', label:'Terminer 5 leçons', key:'lessons', target:5, reward:30},
  {id:'daily', icon:'🔥', label:'Faire 3 défis du jour', key:'daily', target:3, reward:30},
  {id:'boss', icon:'👑', label:'Affronter 1 Boss', key:'boss', target:1, reward:20},
  {id:'reviews', icon:'🧠', label:'Réviser 10 erreurs', key:'reviews', target:10, reward:30},
]
const freshWeek = () => ({ key:weekKey(), xp:0, good:0, lessons:0, daily:0, boss:0, reviews:0 })

function load(){
  try{
    const s = { ...fresh(), ...JSON.parse(localStorage.getItem('l2j-react') || '{}') }
    s.stats = { good:0, bad:0, reviews:0, ...(s.stats||{}) }
    s.cards = s.cards||{}; s.mastery = s.mastery||{}; s.boss = s.boss||{}
    s.activity = s.activity||{}; s.missionClaims = s.missionClaims||{}
    // Migration répétition espacée : anciennes erreurs dues aujourd'hui, étape 0 (J+1)
    for(const qid of Object.keys(s.errors||{})){ const e=s.errors[qid]
      if(e.due==null) e.due=dateKey(); if(e.stage==null) e.stage=0 }
    if(!s.weekly || s.weekly.key!==weekKey()) s.weekly=freshWeek()
    if(s.last && s.last!==day() && s.last!==day(1)) s.streak=0
    return s
  }catch{ return fresh() }
}
const keys = l => [l.key+'L', ...l.quiz.map((_,i)=>l.key+i)]
const norm = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const hash = s => { let h=2166136261; for(const c of s){ h^=c.charCodeAt(0); h=Math.imul(h,16777619) } return h>>>0 }
const seededShuffle = (a,seed) => { const r=[...a]; let s=seed||1
  const rnd=()=>{ s=Math.imul(s^s>>>15,2246822519); s^=s>>>13; return (s>>>0)/4294967296 }
  for(let i=r.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); [r[i],r[j]]=[r[j],r[i]] } return r }
const optionsFor = (qq,qid) => seededShuffle(qq.slice(1,4), hash(qid+dateKey()))
const ALLQ = SUBJECTS.flatMap(s=>s.lecons.flatMap(l=>l.quiz.map((qq,i)=>({
  qid:l.key+i, subId:s.id, subNom:s.nom, lessonTitre:l.titre, qq }))))
const dailyQuestions = () => seededShuffle(ALLQ, hash('daily-'+dateKey())).slice(0,5)
const countDoneLessons = done => SUBJECTS.reduce((a,s)=>a+s.lecons.filter(l=>keys(l).every(k=>done[k])).length,0)
const countKnownCards = cards => Object.values(cards||{}).reduce((a,v)=>a+(v?v.length:0),0)
const bossAttempts = boss => Object.values(boss||{}).reduce((a,b)=>a+(b.attempts||0),0)
// Maîtrise : 0 non commencée · 1 en cours · 2 terminée · 3 maîtrisée
// (terminée = leçon lue + quiz 100% juste ; maîtrisée = terminée + quiz sans faute + flashcards sues)
function lessonState(st,l){
  const k=keys(l), doneCount=k.filter(x=>st.done[x]).length
  const cardsKnown=(st.cards[l.key]||[]).length
  if(doneCount===k.length && st.perfect[l.key] && cardsKnown>=l.cards.length) return 3
  if(doneCount===k.length) return 2
  if(doneCount>0 || cardsKnown>0) return 1
  return 0
}
const STATE_LABEL=['Non commencée','En cours','Terminée','Maîtrisée ★']
const STATE_ICON=['○','◐','✓','★']

function BookIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1z"/><path d="M12 6v14"/></svg>}
function UserIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.8"/><path d="M5 20c.8-4.2 3.4-6 7-6s6.2 1.8 7 6"/></svg>}
function SunIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>}
function MoonIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/></svg>}
function SearchIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>}
function Chevron(){return <span className="chev" aria-hidden="true">›</span>}

// Panneau verre : variant "tinted" (plus de frost) pour les surfaces qui portent du texte,
// "regular" pour les surfaces de contrôle. Budget skill : 8 surfaces/stage max, donc les
// grilles et listes vivent dans UN panneau verre au lieu d'une surface par carte.
function Panel({children, className='', variant='tinted', radius=26, style}){
  return <GlassSurface variant={variant} radius={radius} adaptiveContrast interactive={false}
    className={'glass-panel '+className} style={style}>{children}</GlassSurface>
}
function Cta({children, onClick}){
  return <GlassButton variant="regular" size="lg" adaptiveContrast className="glass-cta"
    style={{width:'100%', justifyContent:'center', marginTop:14}} onClick={onClick}>{children}</GlassButton>
}
function QuizBlock({meta, pick, onPick, onNext, index, total, nextLabel='Continuer'}){
  const qq = meta.qq, options = optionsFor(qq, meta.qid)
  const done = pick!==null, good = pick===qq[1]
  return <>
    <p className="mut">{meta.subNom} · {meta.lessonTitre}</p>
    <p className="mut" style={{marginTop:2}}>Question {index+1}/{total}</p>
    <span className="bar quiz-bar"><u style={{width:(100*(index+(done?1:0))/total)+'%'}}/></span>
    <h2 className="quiz-q" key={meta.qid}>{qq[0]}</h2>
    <Panel className="list-panel">
      {options.map(o=><button key={o} className={'row opt'+(done?(o===qq[1]?' ok':o===pick?' ko':''):'')}
        onClick={()=>{ if(pick===null) onPick(o) }}>{o}</button>)}
      {done && <div className="feedback pop-in"><b>{good?'Correct.':'Faux. La bonne réponse : '+qq[1]+'.'}</b><br/>{qq[4]}</div>}
    </Panel>
    {done && <Cta onClick={onNext}>{nextLabel}</Cta>}
  </>
}

function App(){
  const [st,setSt] = useState(load)
  const [page,setPage] = useState('home') // home | sub | me | daily | errors | boss
  const [tab,setTab] = useState('l')
  const [i,setI] = useState(0)
  const [flip,setFlip] = useState(false)
  const [pick,setPick] = useState(null)
  const [score,setScore] = useState(0)
  const [q,setQ] = useState('')
  const [tier,setTier] = useState(null)
  const [toast,setToast] = useState(null)
  const [confirmReset,setConfirmReset] = useState(false)
  const [redo,setRedo] = useState(null)
  const [searchType,setSearchType] = useState('all') // all | lesson | question | flashcard
  const [searchStatus,setSearchStatus] = useState('all') // all | todo | doing | done | mastered
  const [searchSub,setSearchSub] = useState('all')
  const [bossId,setBossId] = useState('an')
  const [bossSeed,setBossSeed] = useState(1)
  const [bossWrong,setBossWrong] = useState(0)
  const [bossFinished,setBossFinished] = useState(false)
  const toastTimer = useRef(null)

  useEffect(()=>{ try{localStorage.setItem('l2j-react',JSON.stringify(st))}catch{} },[st])
  useEffect(()=>{ document.body.classList.toggle('light', !!st.light)
    document.body.classList.toggle('contrast', !!st.contrast)
    document.body.classList.toggle('big-text', !!st.bigText) },[st.light,st.contrast,st.bigText])

  const showToast = msg => { setToast(msg); clearTimeout(toastTimer.current)
    toastTimer.current=setTimeout(()=>setToast(null),2400) }

  // Une seule mise à jour d'état par action : activité du jour (série), XP, erreurs, stats.
  const act = fn => setSt(prev=>{
    const next = { ...prev, done:{...prev.done}, errors:{...prev.errors},
      daily:{...prev.daily}, days:{...prev.days}, perfect:{...prev.perfect},
      stats:{...prev.stats}, les:{...prev.les}, cards:{...prev.cards},
      mastery:{...prev.mastery}, boss:{...prev.boss}, activity:{...prev.activity},
      missionClaims:{...prev.missionClaims},
      weekly: (prev.weekly && prev.weekly.key===weekKey()) ? {...prev.weekly} : freshWeek() }
    const before = { xp:prev.xp, good:prev.stats.good, bad:prev.stats.bad,
      lessons:countDoneLessons(prev.done), daily:Object.keys(prev.daily).length,
      boss:bossAttempts(prev.boss), reviews:prev.stats.reviews||0,
      cards:countKnownCards(prev.cards) }
    if(next.last!==day()){ next.streak=(next.streak||0)+1; next.last=day() }
    next.bestStreak=Math.max(prev.bestStreak||0,next.streak||0)
    next.days[dateKey()]=1
    fn(next)
    const dXp=Math.max(0,next.xp-before.xp), dGood=Math.max(0,next.stats.good-before.good)
    const dBad=Math.max(0,next.stats.bad-before.bad)
    const today=dateKey(), actDay={xp:0,good:0,bad:0,...(next.activity[today]||{})}
    actDay.xp+=dXp; actDay.good+=dGood; actDay.bad+=dBad; next.activity[today]=actDay
    next.weekly.xp+=dXp; next.weekly.good+=dGood
    next.weekly.lessons+=Math.max(0,countDoneLessons(next.done)-before.lessons)
    next.weekly.daily+=Math.max(0,Object.keys(next.daily).length-before.daily)
    next.weekly.boss+=Math.max(0,bossAttempts(next.boss)-before.boss)
    next.weekly.reviews+=Math.max(0,(next.stats.reviews||0)-before.reviews)
    // Missions hebdo : récompense auto, une fois par semaine et par mission
    for(let pass=0;pass<2;pass++) for(const m of MISSIONS){
      const claimKey=next.weekly.key+':'+m.id
      if(next.weekly[m.key]>=m.target && !next.missionClaims[claimKey]){
        next.missionClaims[claimKey]=1; next.xp+=m.reward
        next.weekly.xp+=m.reward; actDay.xp+=m.reward
        showToast('Mission réussie · +'+m.reward+' XP')
      }
    }
    return next
  })
  const gainIn = (next,key,n) => { if(!next.done[key]){ next.done[key]=1; if(n>0){ next.xp+=n; showToast('+'+n+' XP') } } }
  // Répétition espacée : erreur -> révision J+1, réussie -> J+3, réussie -> J+7, réussie -> effacée.
  // Ratée à n'importe quelle étape -> retour à J+1.
  const answerIn = (next,meta,correct) => {
    if(correct){ next.stats.good++
      const e = next.errors[meta.qid]
      if(e){ next.stats.reviews=(next.stats.reviews||0)+1
        const stage=e.stage||0
        if(stage>=2) delete next.errors[meta.qid]
        else next.errors[meta.qid]={...e, stage:stage+1, due:addDaysKey(stage===0?3:7)} } }
    else { next.stats.bad++
      const e = next.errors[meta.qid]
      next.errors[meta.qid] = { subId:meta.subId, subNom:meta.subNom, lessonTitre:meta.lessonTitre,
        qq:meta.qq, count:(e?e.count:0)+1, stage:0, due:addDaysKey(1), lastWrong:dateKey() } }
  }

  const subject = SUBJECTS.find(s=>s.id===st.cur) || SUBJECTS[0]
  const lesson = subject.lecons[st.les[subject.id]||0] || subject.lecons[0]
  const pct = s => { const k=s.lecons.flatMap(keys); return Math.round(100*k.filter(x=>st.done[x]).length/k.length) }
  const level = [...LEVELS].reverse().find(([min])=>st.xp>=min) || LEVELS[0]
  const levelNo = LEVELS.indexOf(level)+1
  const nextLevel = LEVELS[levelNo] || null
  const totalLessons = SUBJECTS.reduce((a,s)=>a+s.lecons.length,0)
  const doneLessons = SUBJECTS.reduce((a,s)=>a+s.lecons.filter(l=>keys(l).every(k=>st.done[k])).length,0)
  const errorList = Object.entries(st.errors).map(([qid,e])=>({qid,...e}))
    .sort((a,b)=>(a.due||'').localeCompare(b.due||''))
  const dueErrors = errorList.filter(e=>(e.due||dateKey())<=dateKey())
  const nextReview = errorList.find(e=>(e.due||dateKey())>dateKey()) || null
  const masteredLessons = SUBJECTS.reduce((a,s)=>a+s.lecons.filter(l=>lessonState(st,l)===3).length,0)
  const bossSubject = SUBJECTS.find(s=>s.id===bossId) || SUBJECTS[0]
  const bossQs = useMemo(()=>seededShuffle(ALLQ.filter(q=>q.subId===bossId),bossSeed).slice(0,10),[bossId,bossSeed])
  const bossWins = Object.values(st.boss).filter(b=>(b.wins||0)>0).length
  const weekly = (st.weekly && st.weekly.key===weekKey()) ? st.weekly : freshWeek()
  const missionsDone = MISSIONS.filter(m=>weekly[m.key]>=m.target).length
  const dailyDone = !!st.daily[dateKey()]
  const dailyQs = useMemo(dailyQuestions,[])

  const reset = () => { setI(0); setFlip(false); setPick(null); setScore(0) }
  const openSubject = (id,lesIdx,tabTo='l') => { setSt(p=>({...p,cur:id,
      les: lesIdx==null?p.les:{...p.les,[id]:lesIdx}})); setPage('sub'); setTab(tabTo); reset(); scrollTo(0,0) }
  const startBoss = id => { setBossId(id); setBossSeed(Date.now()); setBossWrong(0); setBossFinished(false)
    setPage('boss'); reset(); scrollTo(0,0) }
  const go = v => { setPage(v); reset(); scrollTo(0,0) }
  const startErrors = (list=dueErrors) => { setRedo(list); setPage('errors'); reset(); scrollTo(0,0) }

  // Première leçon pas terminée, en commençant par la matière en cours.
  const nextUp = useMemo(()=>{
    const order=[...SUBJECTS].sort((a,b)=>(b.id===st.cur)-(a.id===st.cur))
    for(const s of order){ const n=s.lecons.findIndex(l=>!keys(l).every(k=>st.done[k]))
      if(n>=0) return {s,l:s.lecons[n],n} }
    return null
  },[st.cur,st.done])

  const filtered = SUBJECTS
  const searching = !!(q.trim() || searchType!=='all' || searchStatus!=='all' || searchSub!=='all')
  const searchIndex = useMemo(()=>SUBJECTS.flatMap(s=>s.lecons.flatMap((l,n)=>[
    {s,l,n,type:'lesson',typeLabel:'Leçon',title:l.titre,
     fields:[l.titre,...l.pts], text:s.nom+' '+l.titre+' '+l.pts.join(' ')},
    ...l.quiz.map(qq=>({s,l,n,type:'question',typeLabel:'Question',title:qq[0],
      fields:[qq[0],qq[1],qq[4]], text:s.nom+' '+l.titre+' '+qq.join(' ')})),
    ...l.cards.map(c=>({s,l,n,type:'flashcard',typeLabel:'Flashcard',title:c[0],
      fields:[c[0],c[1]], text:s.nom+' '+l.titre+' '+c.join(' ')})),
  ])),[])
  const searchResults = useMemo(()=>{
    if(!searching) return []
    const tokens=norm(q).split(/\s+/).filter(Boolean)
    const statusOk = l => { const v=lessonState(st,l)
      return searchStatus==='all' || (searchStatus==='todo'&&v===0) || (searchStatus==='doing'&&v===1)
        || (searchStatus==='done'&&v>=2) || (searchStatus==='mastered'&&v===3) }
    return searchIndex
      .filter(r=>(searchType==='all'||r.type===searchType)
        && (searchSub==='all'||r.s.id===searchSub) && statusOk(r.l)
        && tokens.every(t=>norm(r.text).includes(t)))
      .map(r=>{ const hit=r.fields.find(f=>tokens.some(t=>norm(f).includes(t))) || r.fields[0]
        return {...r, snippet:hit.length>110?hit.slice(0,110)+'…':hit} })
  },[searching,q,searchType,searchStatus,searchSub,searchIndex,st])
  const hour = new Date().getHours()
  const hello = hour>=18||hour<5 ? 'Bonsoir L2J' : 'Bonjour L2J'

  let content
  if(page==='daily'){
    if(i>=dailyQs.length){
      content = <>
        <GlassButton variant="regular" size="sm" adaptiveContrast aria-label="Retour" onClick={()=>go('home')}>‹ Retour</GlassButton>
        <header className="page-head" style={{marginTop:18}}><p className="eyebrow">Défi du jour</p>
          <h1>{score}/{dailyQs.length}</h1>
          <p className="subtitle">{score===dailyQs.length?'Sans faute, défi relevé.':'Défi terminé. Tes erreurs sont dans « À revoir ».'}</p></header>
        <Cta onClick={()=>dueErrors.length?startErrors():go('home')}>{dueErrors.length?'Revoir mes erreurs du jour':'Retour à l’accueil'}</Cta>
      </>
    } else {
      const meta=dailyQs[i]
      content = <>
        <GlassButton variant="regular" size="sm" adaptiveContrast aria-label="Retour" onClick={()=>go('home')}>‹ Retour</GlassButton>
        <header className="page-head" style={{marginTop:18}}><p className="eyebrow">Défi du jour · +25 XP</p>
          <h1>Défi du jour</h1></header>
        <QuizBlock meta={meta} pick={pick} index={i} total={dailyQs.length}
          nextLabel={i===dailyQs.length-1?'Voir le résultat':'Continuer'}
          onPick={o=>{ setPick(o); const good=o===meta.qq[1]; if(good) setScore(score+1)
            act(next=>{ answerIn(next,meta,good); if(good) gainIn(next,meta.qid,10) }) }}
          onNext={()=>{ setPick(null)
            if(i===dailyQs.length-1 && !dailyDone)
              act(next=>{ next.daily[dateKey()]=score; next.xp+=25; showToast('Défi terminé · +25 XP') })
            setI(i+1); scrollTo(0,0) }} />
      </>
    }
  } else if(page==='errors'){
    const list = redo || dueErrors
    if(list.length===0){
      content = <>
        <GlassButton variant="regular" size="sm" adaptiveContrast aria-label="Retour" onClick={()=>go('home')}>‹ Retour</GlassButton>
        <header className="page-head" style={{marginTop:18}}><p className="eyebrow">À revoir · répétition espacée</p>
          <h1>{errorList.length?'Rien à réviser aujourd’hui':'Zéro erreur'}</h1>
          <p className="subtitle">{errorList.length
            ? errorList.length+' révision'+(errorList.length>1?'s':'')+' programmée'+(errorList.length>1?'s':'')
              +(nextReview?' · prochaine : '+fmtDate(nextReview.due)+' (J+'+[1,3,7][nextReview.stage||0]+')':'')
            : 'Rien à revoir. Continue comme ça.'}</p></header>
        {errorList.length>0 && <Panel className="list-panel">
          {errorList.map(e=><div key={e.qid} className="row stat-row">
            <span>{e.subNom} · {e.lessonTitre}<br/><span className="mut">{e.qq[0]}</span></span>
            <b>{fmtDate(e.due)}</b></div>)}
        </Panel>}
        {errorList.length>0 && <Cta onClick={()=>startErrors(errorList)}>Réviser en avance</Cta>}
        <Cta onClick={()=>go('home')}>Retour à l’accueil</Cta>
      </>
    } else if(i>=list.length){
      content = <>
        <GlassButton variant="regular" size="sm" adaptiveContrast aria-label="Retour" onClick={()=>go('home')}>‹ Retour</GlassButton>
        <header className="page-head" style={{marginTop:18}}><p className="eyebrow">À revoir · répétition espacée</p>
          <h1>{score}/{list.length}</h1>
          <p className="subtitle">{dueErrors.length
            ? 'Il reste '+dueErrors.length+' révision'+(dueErrors.length>1?'s':'')+' pour aujourd’hui.'
            : nextReview ? 'Prochaine révision : '+fmtDate(nextReview.due)+'. Le cerveau consolide entre les sessions.'
            : 'Tout est effacé, mémoire propre.'}</p></header>
        <Cta onClick={()=>dueErrors.length?startErrors():go('home')}>{dueErrors.length?'Continuer':'Retour à l’accueil'}</Cta>
      </>
    } else {
      const meta=list[i]
      const stage=meta.stage||0
      content = <>
        <GlassButton variant="regular" size="sm" adaptiveContrast aria-label="Retour" onClick={()=>go('home')}>‹ Retour</GlassButton>
        <header className="page-head" style={{marginTop:18}}><p className="eyebrow">À revoir · étape J+{[1,3,7][stage]}</p>
          <h1>Mes erreurs</h1>
          <p className="subtitle">Bonne réponse : prochaine étape {stage>=2?'= erreur effacée ✓':'dans '+[3,7][stage]+' jours'}. Ratée : retour à demain.</p></header>
        <QuizBlock meta={meta} pick={pick} index={i} total={list.length}
          nextLabel={i===list.length-1?'Voir le résultat':'Continuer'}
          onPick={o=>{ setPick(o); const good=o===meta.qq[1]; if(good) setScore(score+1)
            act(next=>{ answerIn(next,meta,good); if(good) gainIn(next,meta.qid,10) }) }}
          onNext={()=>{ setPick(null); setI(i+1); scrollTo(0,0) }} />
      </>
    }
  } else if(page==='boss'){
    const bInfo = st.boss[bossId] || {best:0,attempts:0,wins:0}
    const hearts = Math.max(0,3-bossWrong)
    if(bossFinished){
      const win = score>=8 && bossWrong<3
      content = <>
        <GlassButton variant="regular" size="sm" adaptiveContrast aria-label="Retour" onClick={()=>go('home')}>‹ Retour</GlassButton>
        <header className="page-head" style={{marginTop:18}}><p className="eyebrow">Boss · {bossSubject.nom}</p>
          <h1>{win?'Boss vaincu 👑':'Boss pas encore tombé'}</h1>
          <p className="subtitle">{score}/10 bonnes réponses · {bossWrong} erreur{bossWrong>1?'s':''}
            {win?' · Il te faut 8/10 pour le battre, c’est fait.':' · Il faut 8/10 et moins de 3 erreurs.'}
            {' '}Record : {bInfo.best}/10.</p></header>
        <Cta onClick={()=>startBoss(bossId)}>Revanche</Cta>
        <Cta onClick={()=>openSubject(bossId)}>Retour à {bossSubject.nom}</Cta>
      </>
    } else {
      const meta=bossQs[i]
      content = <>
        <GlassButton variant="regular" size="sm" adaptiveContrast aria-label="Retour" onClick={()=>go('home')}>‹ Retour</GlassButton>
        <header className="page-head" style={{marginTop:18}}><p className="eyebrow">Boss · {bossSubject.nom} · 10 questions</p>
          <h1>👑 Boss {bossSubject.nom}</h1>
          <p className="subtitle">{'❤️'.repeat(hearts)}{'🖤'.repeat(3-hearts)} · 8/10 pour gagner · 3 erreurs = KO
            {bInfo.best?' · record '+bInfo.best+'/10':''}</p></header>
        <QuizBlock meta={meta} pick={pick} index={i} total={bossQs.length}
          nextLabel={(i===bossQs.length-1||bossWrong>=3)?'Voir le résultat':'Continuer'}
          onPick={o=>{ setPick(o); const good=o===meta.qq[1]
            if(good) setScore(score+1); else setBossWrong(bossWrong+1)
            act(next=>{ answerIn(next,meta,good); if(good) gainIn(next,meta.qid,10) }) }}
          onNext={()=>{ setPick(null)
            if(i===bossQs.length-1 || bossWrong>=3){
              act(next=>{ const prev=next.boss[bossId]||{best:0,attempts:0,wins:0}
                const win=score>=8 && bossWrong<3
                let reward=0
                if(prev.attempts===0) reward+=30
                if(win && prev.wins===0) reward+=50
                next.boss[bossId]={best:Math.max(prev.best,score),attempts:prev.attempts+1,
                  wins:prev.wins+(win?1:0),last:score,lastAt:dateKey()}
                if(reward){ next.xp+=reward; showToast('Boss · +'+reward+' XP') } })
              setBossFinished(true); scrollTo(0,0)
            } else { setI(i+1); scrollTo(0,0) } }} />
      </>
    }
  } else if(page==='me'){
    const answered = st.stats.good+st.stats.bad
    const precision = answered? Math.round(100*st.stats.good/answered):0
    const started = SUBJECTS.filter(s=>s.lecons.some(l=>keys(l).some(k=>st.done[k]))).length
    const badges = [
      ['🌱','Premier pas', st.xp>0], ['🔥','Série de 3 jours', st.streak>=3],
      ['💯','100 XP', st.xp>=100], ['🧭','5 matières touchées', started>=5],
      ['🎯','Quiz sans faute', Object.keys(st.perfect).length>=1],
      ['🏃','10 leçons finies', doneLessons>=10],
      ['⚡','Défi relevé', Object.keys(st.daily).length>=1],
      ['👑','Niveau 5', levelNo>=5],
      ['⭐','5 leçons maîtrisées', masteredLessons>=5],
      ['🥊','Boss vaincu', bossWins>=1],
      ['🧠','25 révisions espacées', (st.stats.reviews||0)>=25],
      ['🏆','Missions de la semaine', missionsDone>=MISSIONS.length],
    ]
    const activeDays = Object.keys(st.days).length
    const monday = new Date(); monday.setDate(monday.getDate()-((monday.getDay()+6)%7))
    const week = Array.from({length:7},(_,n)=>{ const d=new Date(monday); d.setDate(d.getDate()+n); return d })
    const weekXp = week.map(d=>(st.activity[dateKey(d)]||{}).xp||0)
    const maxWeekXp = Math.max(10,...weekXp)
    content = <>
      <header className="page-head">
        <p className="eyebrow">L2J Academy</p>
        <h1>Profil</h1><p className="subtitle">L2J · Terminale Bac Pro AGORA</p>
      </header>
      <Panel className="stats-panel" variant="regular">
        <div className="stats stats-3">
          <div><b>{st.streak}</b><span className="mut">jours de série</span></div>
          <div><b>{st.xp}</b><span className="mut">XP total</span></div>
          <div><b>Niv. {levelNo}</b><span className="mut">{level[1]}</span></div>
        </div>
        <div className="week" aria-label="Activité de la semaine">
          {week.map((d,n)=><span key={n} className={'day-dot'+(st.days[dateKey(d)]?' on':'')+(dateKey(d)===dateKey()?' today':'')}>
            <i>{'LMMJVSD'[n]}</i></span>)}
        </div>
        <div className="chart" aria-label="XP gagnés cette semaine">
          {week.map((d,n)=><span key={n} className="chart-col">
            <b>{weekXp[n]||''}</b>
            <u style={{height:Math.max(4,Math.round(56*weekXp[n]/maxWeekXp))+'px'}}
              className={dateKey(d)===dateKey()?'today':''}/>
            <i>{'LMMJVSD'[n]}</i></span>)}
        </div>
        <p className="mut" style={{marginTop:4}}>XP cette semaine : {weekXp.reduce((a,b)=>a+b,0)}</p>
        {nextLevel
          ? <><span className="bar"><u style={{width:Math.round(100*(st.xp-level[0])/(nextLevel[0]-level[0]))+'%'}}/></span>
              <p className="mut" style={{marginTop:6}}>{nextLevel[0]-st.xp} XP avant le niveau {levelNo+1} · {nextLevel[1]}</p></>
          : <p className="mut" style={{marginTop:10}}>Niveau maximum atteint.</p>}
      </Panel>
      <div className="section-head"><h2>Mes chiffres</h2></div>
      <Panel className="list-panel">
        {[['Leçons terminées', doneLessons+'/'+totalLessons],
          ['Leçons maîtrisées ★', masteredLessons+'/'+totalLessons],
          ['Questions répondues', String(answered)],
          ['Questions réussies', String(st.stats.good)],
          ['Précision', answered? precision+' %':'—'],
          ['Révisions espacées réussies', String(st.stats.reviews||0)],
          ['Erreurs à réviser aujourd’hui', String(dueErrors.length)],
          ['Prochaine révision', nextReview? fmtDate(nextReview.due):'—'],
          ['Boss vaincus', bossWins+'/9'],
          ['Missions de la semaine', missionsDone+'/'+MISSIONS.length],
          ['Meilleure série', (st.bestStreak||st.streak)+' jours'],
          ['Jours actifs', String(activeDays)],
          ['Défi du jour', dailyDone?'Fait ✓':'Pas encore']].map(([a,b])=>
          <div key={a} className="row stat-row"><span>{a}</span><b>{b}</b></div>)}
      </Panel>
      <div className="section-head"><h2>Badges</h2><span className="mut">{badges.filter(b=>b[2]).length}/{badges.length}</span></div>
      <Panel variant="regular" className="grid-panel">
        <div className="badge-grid">{badges.map(([icon,label,got],n)=>
          <div key={label} className={'badge pop-in'+(got?'':' locked')} style={{animationDelay:(n*45)+'ms'}}>
            <i>{icon}</i><span>{label}</span></div>)}</div>
      </Panel>
      <div className="section-head"><h2>Progression</h2><span className="mut">9 matières</span></div>
      <Panel className="list-panel">
        {SUBJECTS.map(s=><button key={s.id} className="row progress-row" onClick={()=>openSubject(s.id)}>
          <span className="row-icon" aria-hidden="true">{ICONS[s.id]}</span>
          <span className="row-main"><span className="row-title">{s.nom}</span>
            <span className="mut">{s.lecons.filter(l=>lessonState(st,l)===3).length}/{s.lecons.length} maîtrisées
              {st.boss[s.id]&&st.boss[s.id].wins?' · Boss 👑':st.boss[s.id]?' · Boss record '+st.boss[s.id].best+'/10':''}</span>
            <span className="bar"><u style={{width:pct(s)+'%'}}/></span></span>
          <span className="row-value">{pct(s)} %</span><Chevron/></button>)}
      </Panel>
      <div className="section-head"><h2>Accessibilité</h2></div>
      <Panel className="list-panel">
        {[['Mode clair','light',!!st.light],['Contraste élevé','contrast',!!st.contrast],
          ['Texte plus grand','bigText',!!st.bigText]].map(([label,key,on])=>
          <button key={key} className="row stat-row" aria-pressed={on}
            onClick={()=>setSt(p=>({...p,[key]:!p[key]}))}>
            <span>{label}</span><span className={'toggle'+(on?' on':'')} aria-hidden="true"><u/></span></button>)}
      </Panel>
      <Cta onClick={()=>{ if(!confirmReset){ setConfirmReset(true); return }
        setSt({...fresh(),light:st.light,contrast:st.contrast,bigText:st.bigText}); setConfirmReset(false); showToast('Progression remise à zéro') }}>
        {confirmReset?'Confirmer la remise à zéro ?':'Remettre la progression à zéro'}</Cta>
    </>
  } else if(page==='sub'){
    let body
    if(tab==='l'){
      body = <><Panel className="lesson-panel"><h3>{lesson.titre}</h3><ul>{lesson.pts.map((p,n)=><li key={n}>{p}</li>)}</ul></Panel>
        <Cta onClick={()=>{act(next=>gainIn(next,lesson.key+'L',20)); setTab('q'); reset(); scrollTo(0,0)}}>J'ai compris, passer au quiz</Cta></>
    } else if(tab==='f'){
      const c=lesson.cards[i]
      const knownArr = st.cards[lesson.key]||[]
      const knownCount = knownArr.length
      const markCard = knows => { act(next=>{ const arr=[...(next.cards[lesson.key]||[])]
          const at=arr.indexOf(i)
          if(knows && at<0) arr.push(i)
          if(!knows && at>=0) arr.splice(at,1)
          next.cards[lesson.key]=arr
          if(knows && arr.length>=lesson.cards.length && next.perfect[lesson.key]
             && keys(lesson).every(k=>next.done[k])) showToast('Leçon maîtrisée ★') })
        setI((i+1)%lesson.cards.length); setFlip(false) }
      body = <><Panel variant="regular" className={'flip-panel'+(flip?' back':'')}>
          <button className="flip" onClick={()=>setFlip(!flip)}>
            <span key={String(flip)+i} className="flip-face">{c[flip?1:0]}</span></button></Panel>
        <p className="mut" style={{marginTop:10}}>Carte {i+1}/{lesson.cards.length} · {knownCount}/{lesson.cards.length} sue{knownCount>1?'s':''}
          {knownArr.includes(i)?' · celle-ci : sue ✓':''} · touche pour retourner</p>
        <div className="duo">
          <GlassButton variant="regular" size="lg" adaptiveContrast className="glass-cta" style={{flex:1,justifyContent:'center'}}
            onClick={()=>markCard(false)}>À revoir</GlassButton>
          <GlassButton variant="regular" size="lg" adaptiveContrast className="glass-cta" style={{flex:1,justifyContent:'center'}}
            onClick={()=>markCard(true)}>Je sais ✓</GlassButton>
        </div>
        <p className="mut" style={{marginTop:10}}>Maîtrise ★ = leçon terminée + quiz sans faute + {lesson.cards.length}/{lesson.cards.length} flashcards sues.</p></>
    } else if(i>=lesson.quiz.length){
      const lesIdx = st.les[subject.id]||0
      const hasNext = lesIdx < subject.lecons.length-1
      body = <><Panel variant="regular" className="flip-panel"><div className="flip-static pop-in">
          <div>{score}/{lesson.quiz.length}</div>
          <p className="mut">{score===lesson.quiz.length?'Sans faute.':'Pas encore acquis. Tes erreurs reviennent demain, puis J+3 et J+7.'}</p>
          <p className="mut">État : {STATE_LABEL[lessonState(st,lesson)]}</p>
        </div></Panel>
        {hasNext
          ? <Cta onClick={()=>openSubject(subject.id,lesIdx+1)}>Leçon suivante : {subject.lecons[lesIdx+1].titre}</Cta>
          : <Cta onClick={()=>go('home')}>Retour à l’accueil</Cta>}
        <Cta onClick={reset}>Recommencer le quiz</Cta></>
    } else {
      const meta={qid:lesson.key+i, subId:subject.id, subNom:subject.nom, lessonTitre:lesson.titre, qq:lesson.quiz[i]}
      body = <QuizBlock meta={meta} pick={pick} index={i} total={lesson.quiz.length}
        nextLabel={i===lesson.quiz.length-1?'Voir le résultat':'Continuer'}
        onPick={o=>{ setPick(o); const good=o===meta.qq[1]; if(good) setScore(score+1)
          act(next=>{ answerIn(next,meta,good); if(good) gainIn(next,meta.qid,10) }) }}
        onNext={()=>{ setPick(null)
          if(i===lesson.quiz.length-1)
            act(next=>{ const m=next.mastery[lesson.key]||{attempts:0,best:0,perfectRuns:0}
              next.mastery[lesson.key]={attempts:m.attempts+1,best:Math.max(m.best,score),
                last:score,perfectRuns:m.perfectRuns+(score===lesson.quiz.length?1:0)}
              if(score===lesson.quiz.length){ next.perfect[lesson.key]=1
                if((next.cards[lesson.key]||[]).length>=lesson.cards.length
                   && keys(lesson).every(k=>next.done[k])) showToast('Leçon maîtrisée ★') } })
          setI(i+1); scrollTo(0,0) }} />
    }
    content = <>
      <GlassButton variant="regular" size="sm" adaptiveContrast aria-label="Retour" onClick={()=>go('home')}>‹ Retour</GlassButton>
      <header className="page-head subject-head">
        <span className="subject-hero" aria-hidden="true">{ICONS[subject.id]}</span>
        <div><h1>{subject.nom}</h1><p className="subtitle">{pct(subject)} % terminé · {subject.lecons.length} leçons
          · {subject.lecons.filter(l=>lessonState(st,l)===3).length} maîtrisée{subject.lecons.filter(l=>lessonState(st,l)===3).length>1?'s':''} ★</p></div>
      </header>
      <span className="bar bar-hero"><u style={{width:pct(subject)+'%'}}/></span>
      <Panel className="list-panel">
        {subject.lecons.map((l,n)=>{ const v=lessonState(st,l)
          return <button key={l.key} className={'row les'+(l===lesson?' on':'')} aria-pressed={l===lesson}
          onClick={()=>{setSt(p=>({...p,les:{...p.les,[subject.id]:n}})); setTab('l'); reset()}}>
          <span>{n+1}. {l.titre}<br/><span className="mut">{STATE_LABEL[v]}</span></span>
          <span className={'state-icon state-'+v} aria-hidden="true">{STATE_ICON[v]}</span></button>})}
        <button className="row progress-row boss-row" onClick={()=>startBoss(subject.id)}>
          <span className="row-icon" aria-hidden="true">👑</span>
          <span className="row-main"><span className="row-title">Boss {subject.nom}</span>
            <span className="mut">10 questions · 8/10 pour gagner · 3 erreurs = KO
              {st.boss[subject.id]?' · record '+st.boss[subject.id].best+'/10':''}
              {st.boss[subject.id]&&st.boss[subject.id].wins?' · vaincu 👑':''}</span></span><Chevron/></button>
      </Panel>
      <div className="tabs-wrap">
        <GlassTabBar variant="regular" interactive adaptiveContrast aria-label="Leçon, quiz ou flashcards"
          items={[{id:'l',label:'Leçon'},{id:'q',label:'Quiz'},{id:'f',label:'Flashcards'}]}
          value={tab} onChange={v=>{setTab(v); reset()}} />
      </div>
      {body}
    </>
  } else {
    content = <>
      <header className="page-head">
        <p className="eyebrow">L2J Academy</p>
        <h1>{hello}</h1><p className="subtitle">Réussir la Terminale Bac Pro</p>
      </header>
      <Panel className="stats-panel" variant="regular">
        <div className="stats">
          <div><b>{st.streak}<small> jours</small></b><span className="mut">Série</span></div>
          <div><b>{st.xp}<small> XP</small></b><span className="mut">Total · Niv. {levelNo} {level[1]}</span></div>
        </div>
      </Panel>
      <Panel variant="regular" radius={999} className="search-panel">
        <span className="search-icon" aria-hidden="true"><SearchIcon/></span>
        <input id="q" type="search" placeholder="Rechercher une matière ou une leçon" aria-label="Rechercher" value={q} onChange={e=>setQ(e.target.value)}/>
      </Panel>
      <div className="chips" role="group" aria-label="Type de résultat">
        {[['all','Tout'],['lesson','Leçons'],['question','Questions'],['flashcard','Flashcards']].map(([v,label])=>
          <button key={v} className={'chip'+(searchType===v?' on':'')} aria-pressed={searchType===v}
            onClick={()=>setSearchType(v)}>{label}</button>)}
      </div>
      <div className="chips" role="group" aria-label="État et matière">
        {[['all','Tous états'],['todo','À faire'],['doing','En cours'],['done','Terminées'],['mastered','Maîtrisées ★']].map(([v,label])=>
          <button key={v} className={'chip'+(searchStatus===v?' on':'')} aria-pressed={searchStatus===v}
            onClick={()=>setSearchStatus(v)}>{label}</button>)}
        <select className="chip chip-select" aria-label="Matière" value={searchSub} onChange={e=>setSearchSub(e.target.value)}>
          <option value="all">Toutes matières</option>
          {SUBJECTS.map(s=><option key={s.id} value={s.id}>{s.nom}</option>)}
        </select>
        {searching && <button className="chip" onClick={()=>{setQ('');setSearchType('all');setSearchStatus('all');setSearchSub('all')}}>Effacer ✕</button>}
      </div>
      {searching ? <>
        <div className="section-head"><h2>Résultats</h2><span className="mut">{searchResults.length} résultat{searchResults.length>1?'s':''}</span></div>
        <Panel className="list-panel">
          {searchResults.slice(0,24).map((r,idx)=><button key={idx} className="row progress-row"
            onClick={()=>openSubject(r.s.id,r.n,r.type==='flashcard'?'f':r.type==='question'?'q':'l')}>
            <span className="row-icon" aria-hidden="true">{ICONS[r.s.id]}</span>
            <span className="row-main"><span className="row-title">{r.title}</span>
              <span className="mut">{r.typeLabel} · {r.s.nom} · {r.l.titre} · {STATE_LABEL[lessonState(st,r.l)]}</span>
              {r.snippet!==r.title && <span className="mut snippet">{r.snippet}</span>}</span><Chevron/></button>)}
          {searchResults.length===0 && <p className="mut empty">Rien trouvé. Essaie un autre mot ou enlève un filtre.</p>}
          {searchResults.length>24 && <p className="mut empty">24 premiers affichés, précise ta recherche.</p>}
        </Panel>
      </> : <>
        <div className="section-head"><h2>Aujourd’hui</h2></div>
        <Panel variant="regular" className="list-panel">
          <button className="row progress-row" onClick={()=>go('daily')}>
            <span className="row-icon" aria-hidden="true">⚡</span>
            <span className="row-main"><span className="row-title">Défi du jour</span>
              <span className="mut">{dailyDone?'Fait aujourd’hui ✓':'5 questions · +25 XP'}</span></span><Chevron/></button>
          <button className="row progress-row" onClick={()=>startErrors()}>
            <span className="row-icon" aria-hidden="true">🧠</span>
            <span className="row-main"><span className="row-title">Révisions du jour</span>
              <span className="mut">{dueErrors.length? dueErrors.length+' erreur'+(dueErrors.length>1?'s':'')+' à réviser aujourd’hui (J+1/J+3/J+7)'
                : nextReview? 'Rien aujourd’hui · prochaine '+fmtDate(nextReview.due)
                : 'Aucune erreur, propre'}</span></span><Chevron/></button>
          <div className="panel-divider"><span>Missions de la semaine</span>
            <span className="mut">{missionsDone}/{MISSIONS.length} · jusqu’à dimanche</span></div>
          {MISSIONS.map(m=>{ const v=Math.min(weekly[m.key],m.target), done=v>=m.target
            return <div key={m.id} className={'row mission'+(done?' done':'')}>
              <span className="row-icon" aria-hidden="true">{m.icon}</span>
              <span className="row-main"><span className="row-title">{m.label}</span>
                <span className="bar"><u style={{width:Math.round(100*v/m.target)+'%'}}/></span></span>
              <span className="row-value">{done?'✓ +'+m.reward+' XP':v+'/'+m.target}</span></div>})}
          <div className="panel-divider"><span>Boss par matière</span>
            <span className="mut">{bossWins}/9 vaincus · 10 questions</span></div>
          <div className="boss-grid">
            {SUBJECTS.map(s=>{ const b=st.boss[s.id]
              return <button key={s.id} className="boss-tile" onClick={()=>startBoss(s.id)}>
                <i>{ICONS[s.id]}</i><span>{s.nom}</span>
                <span className="mut">{b&&b.wins?'👑 '+b.best+'/10':b?'Record '+b.best+'/10':'Pas affronté'}</span>
              </button>})}
          </div>
        </Panel>
        <div className="section-head"><h2>Mes matières</h2><span className="mut">{filtered.length} sur 9</span></div>
        <Panel variant="regular" className="grid-panel">
          <div className="grid">{filtered.map((s,n)=><button key={s.id} className="sub pop-in" style={{animationDelay:(n*40)+'ms'}} onClick={()=>openSubject(s.id)}>
            <i>{ICONS[s.id]}</i><span className="sub-name">{s.nom}</span>
            <span className="sub-meta">{pct(s)} %{s.lecons.some(l=>lessonState(st,l)===3)
              ? ' · '+s.lecons.filter(l=>lessonState(st,l)===3).length+' ★':''}</span></button>)}</div>
        </Panel>
        <div className="section-head"><h2>Continuer à apprendre</h2></div>
        <Panel variant="regular" className="continue-panel">
          {nextUp
            ? <button className="continue" onClick={()=>openSubject(nextUp.s.id,nextUp.n)}>
                <span className="row-icon row-icon-lg" aria-hidden="true">{ICONS[nextUp.s.id]}</span>
                <span className="row-main">
                  <span className="mut">{nextUp.s.nom}</span>
                  <b>{nextUp.l.titre}</b>
                  <span className="bar"><u style={{width:pct(nextUp.s)+'%'}}/></span>
                  <span className="mut">{pct(nextUp.s)} % terminé</span>
                </span>
                <Chevron/>
              </button>
            : <p className="mut empty">Toutes les leçons sont terminées. Respect.</p>}
        </Panel>
      </>}
    </>
  }

  const overlay = { position: tier==='html-in-canvas' ? 'absolute' : 'fixed', inset:0, zIndex:60, pointerEvents:'none' }
  const dock = { position:'absolute', left:'50%', bottom:'max(16px, env(safe-area-inset-bottom))', translate:'-50% 0',
    width:'min(412px, calc(100vw - 28px))', display:'flex', justifyContent:'center' }
  const themePos = { position:'absolute', top:'calc(14px + env(safe-area-inset-top))',
    right:'max(18px, calc(50vw - 197px))', pointerEvents:'auto' }

  return (
    <GlassStage engine="auto" onTierChange={setTier}>
      <main id="app"><div key={page+(page==='sub'?subject.id+tab:'')} className="page-anim">{content}</div></main>
      {toast && <div className="toast" role="status">{toast}</div>}
      <GlassStage.Chrome>
        <div className="chrome-overlay" style={overlay}>
          <GlassScrollEdge position="bottom" tintColor={st.light ? '#ffffff' : '#000000'} />
          <div className="theme-pos" style={themePos}>
            <GlassOrb variant="regular" size="sm" interactive adaptiveContrast className="theme-orb"
              aria-label={st.light ? 'Passer en mode sombre' : 'Passer en mode clair'}
              aria-pressed={!!st.light}
              onClick={()=>setSt(p=>({...p,light:!p.light}))}
              icon={st.light ? <MoonIcon/> : <SunIcon/>} />
          </div>
          <div className="bottom-dock" style={dock}>
            <GlassContainer id="nav" mergeRadius={22}>
              <GlassTabBar variant="regular" interactive adaptiveContrast aria-label="Navigation"
                items={[
                  { id:'home', label:'Apprendre', icon:<BookIcon/> },
                  { id:'me', label:'Profil', icon:<UserIcon/> },
                ]}
                value={page==='me'?'me':'home'} onChange={go} />
            </GlassContainer>
          </div>
        </div>
      </GlassStage.Chrome>
    </GlassStage>
  )
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>)
