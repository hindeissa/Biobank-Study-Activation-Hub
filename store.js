import {useEffect,useRef,useState} from 'react'
import {createClient} from '@supabase/supabase-js'
import {cmcp} from './data'
const url=import.meta.env.VITE_SUPABASE_URL,key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const sb=url&&key?createClient(url,key):null
const LS='biobank-hub-v2'
export function useStudies(){
  const [studies,set]=useState(null),[msg,setMsg]=useState(''),[saving,setSaving]=useState(false)
  const r=useRef({ver:{},pending:{},busy:{}}).current
  async function load(){
    const {data:ok,error:e1}=await sb.rpc('is_member')
    if(e1||!ok)return setMsg(e1?e1.message:'This account is not on the team list. Ask your admin to add your email.')
    let {data,error}=await sb.from('studies').select('*').order('created_at')
    if(error)return setMsg(error.message)
    if(!data.length){const s=cmcp();await sb.from('studies').insert({id:s.id,data:s});data=[{id:s.id,data:s,version:1}]}
    set(old=>{const rows=data.map(row=>{if(r.pending[row.id]||r.busy[row.id])return old?.find(s=>s.id===row.id)||row.data;r.ver[row.id]=row.version;return row.data})
      return [...rows,...(old||[]).filter(s=>(r.pending[s.id]||r.busy[s.id])&&!data.some(d=>d.id===s.id))]})
  }
  async function flush(id){
    if(r.busy[id]||!r.pending[id])return
    r.busy[id]=true
    const s=r.pending[id],v=r.ver[id];delete r.pending[id]
    const q=v?sb.from('studies').update({data:s,version:v+1}).eq('id',id).eq('version',v):sb.from('studies').insert({id,data:s})
    const {data,error}=await q.select()
    r.busy[id]=false
    const idle=()=>setSaving(Object.keys(r.pending).length>0||Object.values(r.busy).some(Boolean))
    if(error){r.pending[id]||=s;setMsg('Not saved yet, retrying. Keep this tab open. '+error.message);setTimeout(()=>flush(id),5000)}
    else if(!data.length){delete r.pending[id];setMsg('A teammate changed this study first. Their version is loaded; please redo your last edit.');idle();load()}
    else{r.ver[id]=data[0].version;setMsg('');flush(id);idle()}
  }
  useEffect(()=>{
    if(!sb){try{set(JSON.parse(localStorage.getItem(LS))||[cmcp()])}catch{set([cmcp()])}return}
    load()
    const ch=sb.channel('studies').on('postgres_changes',{event:'*',schema:'public',table:'studies'},load).subscribe()
    window.addEventListener('focus',load)
    return()=>{sb.removeChannel(ch);window.removeEventListener('focus',load)}
  },[])
  useEffect(()=>{if(!sb&&studies)try{localStorage.setItem(LS,JSON.stringify(studies))}catch{setMsg('Browser storage is full or blocked. Export a backup.')}},[studies])
  const save=s=>{set(all=>all.some(x=>x.id===s.id)?all.map(x=>x.id===s.id?s:x):[...all,s]);if(sb){r.pending[s.id]=s;setSaving(true);flush(s.id)}}
  return {studies,save,msg,saving}
}
