import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {sb,useStudies} from './store'
import {STATUS,uid,blank,duplicate,pct,overall,totals} from './data'
import './styles.css'

const TABS=['Overview','Application Form','Biospecimen Kit','LIS Lab Orders','Activation Checklist']
const STATES=['In Activation','Active','On Hold','Closed']
const cols=x=>x.split('|').map(c=>c.split(':'))
const A=cols('type:Sample type|container:Primary container|ml:Volume mL|qty:Qty|fasting:Fasting status|staff:Collection personnel / dept|siteTemp:Collection site temp|transport:Transport temp|bbTemp:BB temp|storage:Long-term storage|notes:Special instructions')
const B=cols('service:Processing service|derivative:Derivative type|qty:Qty|fluidx:FluidX container / volume|time:Timeframe|hours:Max hours|staff:Processing personnel / dept')
const L=cols('cohort:Cohort value|proc:Lab procedure name|service:Service code (Salama/Epic)|order:Lab order code|os:OpenSpecimen code')
const T=cols('sample:Sample type|code:LIS tube code|lisName:LIS tube name|name:Modified tube name')
const P=cols('name:Name|role:Role|emp:Employee ID|site:Site')
const MORE=cols('longDesc:Extended description|specialty:Study specialty|studySite:Study site|recruitment:Recruitment location|collectionDept:Sample collection department|start:Potential recruitment start|sponsor:Sponsor-funded procedures?|transportBy:Transport personnel|schedule:Transport schedule|econsent:E-consent available?|ecrf:eCRF available?|questionnaire:Recruitment questionnaire?')
const done=s=>s.checklist.filter(d=>pct(d.tasks)===100).length
const label=s=>s.meta.code||s.meta.short

const Bar=({v})=><div className="prog"><div><i style={{width:(v||0)+'%'}}/></div><span>{v==null?'N/A':v+'%'}</span></div>
const Field=({label,value,onChange,type='text',options,wide})=><label className={wide?'wide':''}><span>{label}</span>{options?<select value={value||options[0]} onChange={e=>onChange(e.target.value)}>{options.map(o=><option key={o}>{o}</option>)}</select>:wide?<textarea rows="3" value={value||''} onChange={e=>onChange(e.target.value)}/>:<input type={type} value={value||''} onChange={e=>onChange(e.target.value)}/>}</label>

function Modal({m,close}){
  const [v,setV]=useState(m.value)
  return <div className="veil" onClick={close} onKeyDown={e=>e.key==='Escape'&&close()}><form className="card modal" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()} onSubmit={e=>{e.preventDefault();m.ok(v);close()}}>
    <h3>{m.title}</h3>{m.value!=null?<input autoFocus aria-label={m.title} value={v} onChange={e=>setV(e.target.value)}/>:<p>This removes it for the whole team.</p>}
    <div className="row end"><button type="button" autoFocus={m.value==null} onClick={close}>Cancel</button><button className={m.value!=null?'primary':'danger'}>{m.value!=null?'Save':'Delete'}</button></div></form></div>
}

function Grid({title,c,k,s,up,ask}){
  return <section className="card"><h3>{title}</h3><div className="scroll"><table><thead><tr>{c.map(([f,l])=><th key={f}>{l}</th>)}<th/></tr></thead><tbody>
  {s[k].map(row=><tr key={row.id}>{c.map(([f,l])=><td key={f}><input aria-label={l} placeholder="—" value={row[f]??''} onChange={e=>up(d=>{d[k].find(x=>x.id===row.id)[f]=e.target.value})}/></td>)}<td><button className="icon" aria-label="Delete row" onClick={()=>ask('Delete this row?',()=>up(d=>{d[k]=d[k].filter(x=>x.id!==row.id)}))}>✕</button></td></tr>)}
  </tbody></table></div><button onClick={()=>up(d=>{d[k].push({id:uid()})})}>+ Add Row</button></section>
}

function download(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text]));a.download=name;a.click()}
function csv(s){const out=[['Field','Value']];const walk=(v,p)=>v&&typeof v==='object'?Object.entries(v).forEach(([k,x])=>k!=='id'&&walk(x,p?p+'.'+k:k)):out.push([p,v]);walk(s,'')
  return '\ufeff'+out.map(r=>r.map(c=>'"'+String(c??'').replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\n')}

function Study({s,save,tab,setTab,ask,status}){
  const [open,setOpen]=useState({}),ref=useRef(s);ref.current=s
  const up=fn=>{const d=structuredClone(ref.current);fn(d);ref.current=d;save(d)}
  const m=s.meta,t=totals(s),v=overall(s)
  const F=(k,l,o={})=><Field key={k} label={l} {...o} value={m[k]} onChange={x=>up(d=>{d.meta[k]=x})}/>
  const G=(title,c,k)=><Grid title={title} c={c} k={k} s={s} up={up} ask={ask}/>
  return <>
    <div className="row between"><div><span className="badge">{label(s)}</span><h1>{m.title||m.short}</h1><small role="status">{status}</small></div>
      <div className="row"><span>Export Study</span><button onClick={()=>download(m.short+'.csv',csv(s))}>CSV</button><button onClick={()=>download(m.short+'.json',JSON.stringify(s,null,2))}>JSON</button></div></div>
    <nav className="tabs">{TABS.map((x,i)=><button key={x} className={i===tab?'on':''} onClick={()=>setTab(i)}>{x}</button>)}</nav>
    {tab===0&&<>
      <div className="kpis">{[['🧪','Total mL / patient',t.ml],['🧊','FluidX aliquots / patient',t.al],['📦','Cryotubes / cohort',t.tubes]].map(([i,l,x])=><div className="card" key={l}><i>{i}</i><b>{x}</b><span>{l}</span></div>)}</div>
      <section className="card split"><div className="ring" style={{'--v':v||0}}><b>{v==null?'N/A':v+'%'}</b></div><div><h3>Deliverables</h3>{s.checklist.map(d=><div className="dline" key={d.id}><span>{d.name}</span><Bar v={pct(d.tasks)}/></div>)}</div></section>
      <section className="card"><h3>Study details</h3><div className="form">{F('title','Study title',{wide:true})}{F('short','Short title')}{F('code','Short code')}{F('sites','Sites (comma separated)')}{F('cohort','Cohort size')}{F('state','Study status',{options:STATES})}</div></section></>}
    {tab===1&&<><section className="card"><h3>Application details</h3><div className="form">{F('patientTitle','Patient-facing title')}{F('irb','MRRU/MBRU IRB no.')}{F('ethics','IRB/DSREC status',{options:['Pending','Approved']})}{F('approved','Approval date',{type:'date'})}{F('expiry','Expiry date',{type:'date'})}{F('dsrec','DSREC no.')}{F('epic','Epic study no.')}{F('pi','Principal investigator')}{F('tags','Research area tags (comma separated)')}{F('desc',`Brief description (${(m.desc||'').length}/200)`,{wide:true})}{MORE.map(([k,l])=>F(k,l,{wide:['longDesc','recruitment'].includes(k)}))}</div></section>{G('Site PIs and co-investigators',P,'team')}</>}
    {tab===2&&<>{G('Section A · Sample collection',A,'a')}{G('Section B · Sample processing',B,'b')}</>}
    {tab===3&&<>{G('Lab procedure',L,'lis')}{G('LIS tube codes',T,'tubes')}</>}
    {tab===4&&<>{s.checklist.map(d=>{const edit=fn=>up(n=>{fn(n.checklist.find(x=>x.id===d.id))}),o=open[d.id]
      return <section className="card" key={d.id}><button className="acc" aria-expanded={!!o} onClick={()=>setOpen({...open,[d.id]:!o})}><span>{o?'▾':'▸'}</span><strong>{d.name}</strong>{d.phase&&<small>{d.phase}</small>}<Bar v={pct(d.tasks)}/></button>
        {o&&<><div className="row"><input className="grow" aria-label="Deliverable name" value={d.name} onChange={e=>edit(x=>{x.name=e.target.value})}/><button className="icon" aria-label="Delete deliverable" onClick={()=>ask('Delete this deliverable and its tasks?',()=>up(n=>{n.checklist=n.checklist.filter(x=>x.id!==d.id)}))}>🗑</button></div>
        {d.tasks.map(k=>{const set=(f,x)=>edit(y=>{y.tasks.find(z=>z.id===k.id)[f]=x});return <div className="task" key={k.id}><textarea rows="1" aria-label="Task" value={k.name} onChange={e=>set('name',e.target.value)}/><select aria-label="Status" className={'pill s'+STATUS.indexOf(k.status)} value={k.status} onChange={e=>set('status',e.target.value)}>{STATUS.map(x=><option key={x}>{x}</option>)}</select><input aria-label="Notes" placeholder="Add a note…" value={k.notes||''} onChange={e=>set('notes',e.target.value)}/><button className="icon" aria-label="Delete task" onClick={()=>ask('Delete this task?',()=>edit(y=>{y.tasks=y.tasks.filter(z=>z.id!==k.id)}))}>✕</button></div>})}
        <button onClick={()=>edit(x=>{x.tasks.push({id:uid(),name:'New task',status:STATUS[0],notes:''})})}>+ Add Task</button></>}</section>})}
      <button className="primary" onClick={()=>{const id=uid();up(n=>{n.checklist.push({id,name:'D'+(n.checklist.length+1)+' New deliverable',tasks:[]})});setOpen({...open,[id]:true})}}>+ Add Deliverable</button></>}
  </>
}

function Hub({theme,toggle}){
  const {studies,save,msg,saving}=useStudies()
  const [cur,setCur]=useState(null),[tab,setTab]=useState(0),[side,setSide]=useState(false),[q,setQ]=useState(''),[filter,setFilter]=useState('All'),[table,setTable]=useState(false),[exp,setExp]=useState(null),[modal,setModal]=useState(null)
  if(!studies)return <div className="login"><p>{msg||'Loading studies…'}</p>{sb&&<button onClick={()=>sb.auth.signOut()}>Sign Out</button>}</div>
  const all=studies.filter(s=>!s.deleted),s=all.find(x=>x.id===cur)
  const go=(id,t=0)=>{setCur(id);setTab(t);setSide(false);window.scrollTo(0,0)}
  const add=n=>{save(n);go(n.id)}
  const ask=(title,ok,value)=>setModal({title,ok,value})
  const status=msg?'Not saved':saving?'Saving…':sb?'All changes saved':'Saved on this device only'
  const scores=all.map(overall).filter(v=>v!=null),count=f=>all.filter(f).length
  const list=all.filter(x=>(filter==='All'||(filter==='Pending IRB'?x.meta.ethics==='Pending':x.meta.state===filter))&&[x.meta.short,x.meta.code,x.meta.title,x.meta.sites].join(' ').toLowerCase().includes(q.toLowerCase()))
  const menu=x=>{const act=fn=>e=>{e.currentTarget.closest('details').open=false;fn()};return <details className="menu"><summary aria-label="Study actions">⋯</summary><div>
    <button onClick={act(()=>add(duplicate(x)))}>Duplicate</button>
    <button onClick={act(()=>ask('Rename study',v=>{if(!v.trim())return;const m={...x.meta,title:v};if(/^New study|\(copy\)$/.test(m.short))m.short=v;save({...x,meta:m})},x.meta.title||x.meta.short))}>Rename</button>
    <button onClick={act(()=>ask('Delete “'+label(x)+'”?',()=>{save({...x,deleted:true});if(cur===x.id)go(null)}))}>Delete</button></div></details>}
  const sites=x=>(x.meta.sites||'').split(',').filter(v=>v.trim()).map(v=><span className="tag" key={v}>{v.trim()}</span>)
  const h=new Date().getHours()
  return <div className="app">
    <button className="burger" aria-label="Menu" onClick={()=>setSide(!side)}>☰</button>
    <aside className={side?'open':''}>
      <h2>🧬 Biobank Hub</h2><small><span className={'dot'+(msg||saving?' busy':sb?'':' off')}/>{msg?'Sync issue':saving?'Saving…':sb?'Synced with team':'Local mode'}</small>
      <button className={s?'':'on'} onClick={()=>go(null)}>Dashboard</button>
      <h4>Active Studies</h4>{all.filter(x=>x.meta.state!=='Closed').map(x=><div key={x.id}><button className={x.id===cur?'on':''} onClick={()=>go(x.id)}>{label(x)}</button>
        {x.id===cur&&<div className="sub">{TABS.map((n,i)=><button key={n} className={i===tab?'on':''} onClick={()=>go(x.id,i)}>{n}</button>)}</div>}</div>)}
      <div className="foot"><button className="primary" onClick={()=>add(blank())}>+ New Study</button><button onClick={toggle}>{theme==='dark'?'☀️ Light mode':'🌙 Dark mode'}</button>{sb&&<button onClick={()=>sb.auth.signOut()}>Sign Out</button>}</div>
    </aside>
    <main>
      {msg&&<p className="alert" role="alert">{msg}</p>}
      {s?<Study key={s.id} s={s} save={save} tab={tab} setTab={setTab} ask={ask} status={status}/>:<>
        <div className="row between"><div><h1>Good {h<12?'morning':h<18?'afternoon':'evening'} 👋</h1><p className="muted">Track and coordinate your biobank studies in one place</p></div><button className="primary" onClick={()=>add(blank())}>+ New Study</button></div>
        <div className="kpis">{[['📚','Total Studies',all.length],['✅','Active',count(x=>x.meta.state==='Active')],['🚀','In Activation',count(x=>x.meta.state==='In Activation')],['⏳','Pending IRB/DSREC',count(x=>x.meta.ethics==='Pending')],['📈','Avg Readiness',scores.length?Math.round(scores.reduce((a,b)=>a+b)/scores.length)+'%':'N/A']].map(([i,l,v])=><div className="card" key={l}><i>{i}</i><b>{v}</b><span>{l}</span></div>)}</div>
        <div className="row"><input className="grow" placeholder="Search studies…" aria-label="Search studies" value={q} onChange={e=>setQ(e.target.value)}/>{['All','Active','In Activation','Pending IRB'].map(f=><button key={f} className={'chip'+(f===filter?' on':'')} onClick={()=>setFilter(f)}>{f}</button>)}<button onClick={()=>setTable(!table)}>{table?'▦ Card view':'☰ Table view'}</button></div>
        {!list.length&&<p className="muted">No studies match. Clear the search or create a new study.</p>}
        {table?<section className="card scroll"><table><thead><tr>{['Study','Sites','Cohort','Progress','Deliverables',''].map((x,i)=><th key={i}>{x}</th>)}</tr></thead>{list.map(x=><tbody key={x.id}><tr><td><button className="link" onClick={()=>go(x.id)}>{label(x)}</button></td><td>{sites(x)}</td><td>{x.meta.cohort||'—'}</td><td><Bar v={overall(x)}/></td><td><button aria-expanded={exp===x.id} onClick={()=>setExp(exp===x.id?null:x.id)}>{done(x)} of {x.checklist.length} {exp===x.id?'▴':'▾'}</button></td><td>{menu(x)}</td></tr>
          {exp===x.id&&<tr><td colSpan="6"><div className="form">{x.checklist.map(d=><div key={d.id}>{d.name}<Bar v={pct(d.tasks)}/></div>)}</div></td></tr>}</tbody>)}</table></section>
        :<div className="cards">{list.map(x=><article className="card" key={x.id}><div className="row between"><span className="badge">{label(x)}</span>{menu(x)}</div><h3 className="clamp" title={x.meta.title}>{x.meta.title||x.meta.short}</h3><div>{sites(x)}</div><p className="muted">Cohort size: {x.meta.cohort||'—'}</p><Bar v={overall(x)}/><p className="muted">{done(x)} of {x.checklist.length} deliverables complete</p><button onClick={()=>go(x.id)}>Open Workspace →</button></article>)}</div>}
      </>}
    </main>
    {modal&&<Modal m={modal} close={()=>setModal(null)}/>}
  </div>
}

function App(){
  const [session,setSession]=useState(null),[f,setF]=useState({}),[err,setErr]=useState('')
  const [theme,setTheme]=useState(()=>{try{return localStorage.getItem('hub-theme')||'light'}catch{return 'light'}})
  useEffect(()=>{document.documentElement.dataset.theme=theme;try{localStorage.setItem('hub-theme',theme)}catch{}},[theme])
  useEffect(()=>{if(!sb)return;const {data}=sb.auth.onAuthStateChange((_,x)=>setSession(x));return()=>data.subscription.unsubscribe()},[])
  if(!sb||session)return <Hub key={session?.user.id} theme={theme} toggle={()=>setTheme(theme==='dark'?'light':'dark')}/>
  const login=async e=>{e.preventDefault();const {error}=await sb.auth.signInWithPassword(f);setErr(error?.message||'')}
  return <form className="login card" onSubmit={login}><h2>🧬 Biobank Study Activation Hub</h2>{['email','password'].map(k=><Field key={k} label={k==='email'?'Email':'Password'} type={k} value={f[k]} onChange={v=>setF({...f,[k]:v})}/>)}{err&&<p className="alert">{err}</p>}<button className="primary">Sign in</button></form>
}
createRoot(document.getElementById('root')).render(<App/>)
