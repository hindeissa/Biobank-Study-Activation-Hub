export const STATUS=['Not Started','In Progress','Not Applicable','Completed']
export const uid=()=>crypto.randomUUID()
const task=(name,status=STATUS[0],notes='')=>({id:uid(),name,status,notes})
// name: tasks. * = Completed, ~ = In Progress in the workbook
const TEMPLATE=[['','D1 Documents','IRB Approval - Letter*|DSREC Approval - Letter*|Site Approval*|Study Activation Form*|Biospecimen Handling SOPs*|e-Consent~|Questionnaires/Clinical Data Form*'],
['','D2 Training','Biobank Training (Essentials of Biobanking)|OpenSpecimen Training|Epic Training (RC/Epic Team)|RC Consent and Recruitment Training (Recruiters/Physician)|Lab Training (if applicable)'],
['','D3 Procurement','Consumables and inventory requirements check*'],
['','D4 OpenSpecimen CP Activation','Select CP model|Design CP configuration|Create user accounts and role assignments|Develop demo CP|Finalize CP setup|Implement HL7 integration requirement|Deploy to production|Network activation (site specific)'],
['Recruitment','D5 E-Consent Activation','Study activation process — Engage RGS Research Concierge Team*|Configure and activate e-Consent in the system|Verify activation and conduct user testing'],
['Recruitment','D6 Lab Order Activation','Configure lab order in LIS~|Deploy laboratory order in Epic / LIS~|Perform end-to-end testing and confirm activation~'],
['Recruitment','D7 Recruitment Site Team Onboarding','Recruitment Activation Meeting|Demonstrate recruitment workflow|Assign communication channels / contact person|Share relevant material'],
['Collection','D8 Collection Site Team Onboarding','Collection Activation Meeting|Demonstrate collection workflow|Assign communication channels / contact person|Share relevant material|Deploy collection kit (inventory)|Complete readiness assessment and sign-off'],
['Transport','D9 Transport Team Onboarding','DH Transport Team approval — HQ~|Conduct transport team orientation and training|Complete readiness assessment and sign-off']]
const checklist=real=>TEMPLATE.map(([phase,name,t])=>({id:uid(),phase,name,tasks:t.split('|').map(x=>task(x.replace(/[*~]$/,''),real&&x.endsWith('*')?'Completed':real&&x.endsWith('~')?'In Progress':undefined,real&&x.startsWith('RC Consent')?"Site PI's and RA's":''))}))
export const blank=()=>({id:uid(),meta:{short:'New study',code:'',title:'',state:'In Activation',ethics:'Pending',sites:'',cohort:''},a:[],b:[],lis:[],tubes:[],team:[],checklist:checklist()})
export const duplicate=s=>{const n=blank();n.meta.short=s.meta.short+' (copy)';n.checklist=s.checklist.map(d=>({id:uid(),phase:d.phase,name:d.name,tasks:d.tasks.map(t=>task(t.name))}));return n}
const rows=(keys,list)=>list.map(r=>({id:uid(),...Object.fromEntries(r.split('|').map((v,i)=>[keys.split('|')[i],v]))}))
export function cmcp(){const s=blank();s.id='cmcp';s.checklist=checklist(true)
const title='Genomics of Inherited Cardiomyopathies and Channelopathies and Their Implication in Sudden Cardiac Death in a UAE-based Population'
Object.assign(s.meta,{short:'CMCP',code:'CMCP',title,ethics:'Approved',sites:'AJCH, DH, RH',cohort:'100 to 150',patientTitle:'UAE Heart Genetics Study',irb:'MBRU IRB-2025-63',approved:'2026-04-03',expiry:'2027-04-03',dsrec:'DSREC-04/2026_43',epic:'376',tags:'Genetics, Blood, Heart, Lung',
desc:"A study on inherited heart conditions that can run in families and may increase the risk of serious heart rhythm problems. By studying genetics we'll understand these conditions and support earlier diagnosis, and future care.",
longDesc:'This study looks at inherited heart conditions that can run in families and may increase the risk of serious heart rhythm problems. By studying patients’ genes and health information, we hope to better understand these conditions in the UAE and support earlier diagnosis, family screening, and future care.',
specialty:'Cardiology: Adult and Pediatric Cardiology, Electrophysiology, Heart Failure',studySite:'Rashid Hospital, Dubai Hospital, Al Jalila Children’s Hospital',
recruitment:'Rashid Hospital: Cardiology, Cardiac Electrophysiology, Cardiac Care Unit, Emergency & Critical Care Department. Al Jalila Children’s Hospital: Pediatric Cardiology Clinic; Pediatric Cardiac Intensive Care Unit (CICU). Dubai Hospital: Cardiology, Cardiac Surgery',
collectionDept:'Laboratory Medicine and Pathology (Phlebotomy)',start:'02.01.2027',sponsor:'No',transportBy:'Dubai Health, Study Team',schedule:'Will be provided later',econsent:'Yes',ecrf:'Yes',questionnaire:'No'})
s.a=rows('type|container|ml|qty|staff|siteTemp|transport|bbTemp',['Whole Blood|EDTA|10|1|Phlebotomist|4°C|4°C|4°C','Whole Blood|EDTA|10|1||4°C|4°C|4°C','Blood|Tempus RNA|3|1||4°C|4°C|4°C','Blood|EDTA|5|1||4°C|4°C|4°C'])
s.b=rows('service|derivative|qty|fluidx|time',['Aliquoting|WB|2|FluidX 1 mL|On receiving','Fractionation (Phase Separation)|Plasma|8|FluidX 0.5 mL|On receiving','Fractionation (Phase Separation)|Plasma|8|FluidX 0.5 mL','RNA Extraction|RNA|1|FluidX 0.5 mL','PBMC Extraction|PBMC|2|FluidX 1.5 mL'])
s.lis=rows('cohort|proc|service|order|os',['CMCP|Biobank-CMCP-Inherited_CardioMyopathy-Channelopathies|3020008|LAB3340|CMCP'])
s.tubes=rows('sample|code|lisName|name',['Blood|LBNK1|BD Vacutainer K2 EDTA|EDTA1 10 mL','Blood|LBNK2|BD Vacutainer K2 EDTA|EDTA2 10 mL','||BD Vacutainer K2 EDTA|EDTA2 5 mL','Blood|TMBNK|Tempus RNA Tube|Tempus 3 mL'])
return s}
export const pct=tasks=>{const t=tasks.filter(x=>x.status!=='Not Applicable');return t.length?Math.round(100*t.filter(x=>x.status==='Completed').length/t.length):null}
export const overall=s=>pct(s.checklist.flatMap(d=>d.tasks))
export function totals(s){const sum=(r,f)=>r.reduce((n,x)=>n+f(x),0);const ml=sum(s.a,x=>(+x.ml||0)*(+x.qty||0)),al=sum(s.b,x=>+x.qty||0)
const n=(String(s.meta.cohort).replace(/,/g,'').match(/\d+/g)||[]).map(x=>(x*al).toLocaleString())
return {ml,al,tubes:n.join('–')||'—'}}
