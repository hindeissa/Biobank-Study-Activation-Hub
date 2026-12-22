import {useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {sb,useStudies} from './store'
import {STATUS,uid,blank,duplicate,pct,overall,totals} from './data'
import './styles.css'
const Bar=({v})=><div className="bar"><i style={{width:(v||0)+'%'}}/><span>{v==null?'N/A':v+'%'}</span></div>
const Field=({label,value,onChange,type='text',options})=><label>{label}{options?<select value={value||options[0]} onChange={e=>onChange(e.target.value)}>{options.map(o=><option key={o}>{o}</option>)}</select>:<input type={type} value={value||''} onChange={e=>onChange(e.target.value)}/>}</label>
const cols=x=>x.split('|').map(c=>c.split(':'))
const A=cols('type:Sample type|container:Primary container|ml:Volume mL|qty:Qty|fasting:Fasting status|staff:Collection personnel / dept|siteTemp:Collection site temp|transport:Transport temp|bbTemp:BB temp|storage:Long-term storage|notes:Special instructions')
const B=cols('service:Processing service|derivative:Derivative type|qty:Qty|fluidx:FluidX container / volume|time:Timeframe|hours:Max hours|staff:Processing personnel / dept')
const L=cols('cohort:Cohort value|proc:Lab procedure name|service:Service code (Salama/Epic)|order:Lab order code|os:OpenSpecimen code')
const T=cols('sample:Sample type|code:LIS tube code|lisName:LIS tube name|name:Modified tube name')
const P=cols('name:Name|role:Role|emp:Employee ID|site:Site')
function Grid({title,c,k,s,up}){return <section><h3>{title}</h3><div className="scroll"><table><thead><tr>{c.map(([f,l])=><th key={f}>{l}</th>)}<th/></tr></thead><tbody>
{s[k].map((row,i)=><tr key={row.id}>{c.map(([f,l])=><td key={f}><input aria-label={l} value={row[f]??''} onChange={e=>up(d=>{d[k][i][f]=e.target.value})}/></td>)}<td><button className="x" aria-label="Delete row" onClick={()=>confirm('Delete this row?')&&up(d=>{d[k].splice(i,1)})}>×</button></td></tr>)}
</tbody></table></div><button onClick={()=>up(d=>{d[k].push({id:uid()})})}>+ Add row</button></section>}
function download(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text]));a.download=name;a.click()}
function csv(s){const out=[['Field','Value']];const walk=(v,p)=>v&&typeof v==='object'?Object.entries(v).forEach(([k,x])=>k!=='id'&&walk(x,p?p+'.'+k:k)):out.push([p,v]);walk(s,'')
return '\ufeff'+out.map(r=>r.map(c=>'"'+String(c??'').replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\n')}
const TABS=['Study summary','Application form','Biospecimen management','LIS lab order','Activation tracker']
function Study({s,save}){
  const [tab,setTab]=useState(0),m=s.meta,t=totals(s)
  const up=fn=>{const d=structuredClone(s);fn(d);save(d)}
  const F=(k,label,type,options)=><Field key={k} label={label} type={type} options={options} value={m[k]} onChange={v=>up(d=>{d.meta[k]=v})}/>
  return <><header><h1>{m.short}</h1><div><button onClick={()=>download(m.short+'.csv',csv(s))}>Export CSV</button><button onClick={()=>download(m.short+'.json',JSON.stringify(s,null,2))}>Export JSON</button></div></header>
  <nav>{TABS.map((x,i)=><button key={x} className={i===tab?'on':''} onClick={()=>setTab(i)}>{x}</button>)}</nav>
  {tab===0&&<><section className="form">{F('title','Study title')}{F('short','Short title')}{F('code','Short code')}{F('sites','Sites (comma separated)')}{F('cohort','Cohort size')}{F('state','Study status',undefined,['In Activation','Active','On Hold','Closed'])}</section>
  <div className="tiles">{[['Total mL per patient',t.ml],['FluidX aliquots per patient',t.al],['Cryotubes per cohort',t.tubes]].map(([l,v])=><div key={l}><b>{v}</b>{l}</div>)}</div>
  <section><h3>Overall activation</h3><Bar v={overall(s)}/>{s.checklist.map(d=><div key={d.id}><p>{d.name}</p><Bar v={pct(d.tasks)}/></div>)}</section></>}
  {tab===1&&<><section className="form">{F('patientTitle','Patient-facing title')}{F('irb','MRRU/MBRU IRB no.')}{F('ethics','IRB/DSREC status',undefined,['Pending','Approved'])}{F('approved','Approval date','date')}{F('expiry','Expiry date','date')}{F('dsrec','DSREC no.')}{F('epic','Epic study no.')}{F('pi','Principal investigator')}{F('tags','Research area tags (comma separated)')}{F('desc',`Brief description (${(m.desc||'').length}/200 characters)`)}{[['longDesc','Extended description'],['specialty','Study specialty'],['studySite','Study site'],['recruitment','Recruitment location'],['collectionDept','Sample collection department'],['start','Potential recruitment start'],['sponsor','Sponsor-funded procedures?'],['transportBy','Transport personnel'],['schedule','Transport schedule'],['econsent','E-consent available?'],['ecrf','eCRF available?'],['questionnaire','Recruitment questionnaire?']].map(([k,l])=>F(k,l))}</section>
  <div>{(m.tags||'').split(',').filter(x=>x.trim()).map((x,i)=><em key={i}>{x}</em>)}</div><Grid title="Site PIs and co-investigators" c={P} k="team" s={s} up={up}/></>}
  {tab===2&&<><Grid title="Section A: collection" c={A} k="a" s={s} up={up}/><Grid title="Section B: processing" c={B} k="b" s={s} up={up}/></>}
  {tab===3&&<><Grid title="Lab procedure" c={L} k="lis" s={s} up={up}/><Grid title="LIS tube codes" c={T} k="tubes" s={s} up={up}/></>}
  {tab===4&&<>{s.checklist.map((d,i)=><section key={d.id}>{d.phase&&d.phase!==s.checklist[i-1]?.phase&&<h3>{d.phase}</h3>}<div className="row"><input className="h" aria-label="Deliverable name" value={d.name} onChange={e=>up(n=>{n.checklist[i].name=e.target.value})}/><button onClick={()=>confirm('Delete this deliverable and its tasks?')&&up(n=>{n.checklist.splice(i,1)})}>Delete deliverable</button></div><Bar v={pct(d.tasks)}/>
    {d.tasks.map((k,j)=>{const edit=(f,v)=>up(n=>{n.checklist[i].tasks[j][f]=v});return <div className="task" key={k.id}><input aria-label="Task" value={k.name} onChange={e=>edit('name',e.target.value)}/><select aria-label="Status" className={'pill s'+STATUS.indexOf(k.status)} value={k.status} onChange={e=>edit('status',e.target.value)}>{STATUS.map(o=><option key={o}>{o}</option>)}</select><input aria-label="Notes" placeholder="Notes" value={k.notes} onChange={e=>edit('notes',e.target.value)}/><button className="x" aria-label="Delete task" onClick={()=>confirm('Delete this task?')&&up(n=>{n.checklist[i].tasks.splice(j,1)})}>×</button></div>})}
    <button onClick={()=>up(n=>{n.checklist[i].tasks.push({id:uid(),name:'New task',status:STATUS[0],notes:''})})}>+ Add task</button></section>)}
    <button onClick={()=>up(n=>{n.checklist.push({id:uid(),name:'D'+(n.checklist.length+1)+' New deliverable',tasks:[]})})}>+ Add deliverable</button></>}
  </>
}
function Hub(){
  const {studies,save,msg}=useStudies(),[open,setOpen]=useState(null),[q,setQ]=useState(''),[state,setState]=useState('All statuses'),[src,setSrc]=useState('')
  if(!studies)return <main><p>{msg||'Loading studies…'}</p>{sb&&<button onClick={()=>sb.auth.signOut()}>Sign out</button>}</main>
  const cur=studies.find(s=>s.id===open),scores=studies.map(overall).filter(v=>v!=null)
  const add=s=>{save(s);setOpen(s.id)}
  const list=studies.filter(s=>(state==='All statuses'||s.meta.state===state)&&[s.meta.short,s.meta.code,s.meta.title,s.meta.sites].join(' ').toLowerCase().includes(q.toLowerCase()))
  const keys=s=>s.checklist.map(d=>{const v=pct(d.tasks);return <em key={d.id} className={v===100?'s3':v>0||d.tasks.some(t=>t.status==='In Progress')?'s1':v==null?'s2':'s0'}>{d.name}: {v==null?'N/A':v+'%'}</em>})
  return <main><div className="top"><button onClick={()=>setOpen(null)}>{cur?'← All studies':'Biobank Study Activation Hub'}</button>{sb?<button onClick={()=>sb.auth.signOut()}>Sign out</button>:<small>Local mode: saved on this device only</small>}</div>
  {msg&&<p className="alert" role="alert">{msg}</p>}
  {cur?<Study key={cur.id} s={cur} save={save}/>:<>
  <div className="tiles">{[['Total studies',studies.length],['Active',studies.filter(s=>s.meta.state==='Active').length],['In activation',studies.filter(s=>s.meta.state==='In Activation').length],['Pending IRB/DSREC',studies.filter(s=>s.meta.ethics==='Pending').length],['Average readiness',scores.length?Math.round(scores.reduce((a,b)=>a+b)/scores.length)+'%':'N/A']].map(([l,v])=><div key={l}><b>{v}</b>{l}</div>)}</div>
  <div className="row"><input placeholder="Search title, code or site" value={q} onChange={e=>setQ(e.target.value)}/><select value={state} onChange={e=>setState(e.target.value)}>{['All statuses','In Activation','Active','On Hold','Closed'].map(o=><option key={o}>{o}</option>)}</select><button className="primary" onClick={()=>add(blank())}>+ New study</button>
  <select aria-label="Study to duplicate" value={src} onChange={e=>setSrc(e.target.value)}><option value="">Choose study to copy</option>{studies.map(s=><option key={s.id} value={s.id}>{s.meta.short}</option>)}</select><button disabled={!src} onClick={()=>add(duplicate(studies.find(s=>s.id===src)))}>Duplicate study</button></div>
  <div className="cards">{list.map(s=><section key={s.id}><button className="link" onClick={()=>setOpen(s.id)}>{s.meta.short}</button><p>{s.meta.title}</p><Bar v={overall(s)}/>{keys(s)}</section>)}</div>
  {!list.length&&<p>No studies match. Clear the search or create a new study.</p>}
  <section className="scroll"><table><thead><tr>{['Study','Code','Sites','Cohort','Activation','Deliverables'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{list.map(s=><tr key={s.id}><td><button className="link" onClick={()=>setOpen(s.id)}>{s.meta.short}</button></td><td>{s.meta.code}</td><td>{s.meta.sites}</td><td>{s.meta.cohort}</td><td><Bar v={overall(s)}/></td><td>{keys(s)}</td></tr>)}</tbody></table></section></>}
  </main>
}
function App(){
  const [session,setSession]=useState(null),[f,setF]=useState({}),[err,setErr]=useState('')
  useEffect(()=>{if(!sb)return;const {data}=sb.auth.onAuthStateChange((_,x)=>setSession(x));return()=>data.subscription.unsubscribe()},[])
  if(!sb||session)return <Hub key={session?.user.id}/>
  const login=async e=>{e.preventDefault();const {error}=await sb.auth.signInWithPassword(f);setErr(error?.message||'')}
  return <form className="login" onSubmit={login}><h1>Biobank Study Activation Hub</h1>{['email','password'].map(k=><Field key={k} label={k==='email'?'Email':'Password'} type={k} value={f[k]} onChange={v=>setF({...f,[k]:v})}/>)}{err&&<p className="alert">{err}</p>}<button className="primary">Sign in</button></form>
}
createRoot(document.getElementById('root')).render(<App/>)
