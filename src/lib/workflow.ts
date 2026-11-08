import type { Policy, ValidationIssue, WorkflowDefinition, WorkflowEdge, WorkflowNode, WorkflowVersion } from '@/types/workspace';
export const nodeTypes: WorkflowNode['type'][]=['trigger','agent','checkpoint','condition','fork','join','loop','action','wait','subworkflow','end'];
export function createNode(type:WorkflowNode['type'],id:string=crypto.randomUUID()):WorkflowNode {
 const base={id,name:`New ${type}`,position:{x:0,y:0},inputs:[],outputs:[],notes:''};
 switch(type){
 case 'trigger':return {...base,type,config:{trigger:{type:'manual',parameters:{}}}};
 case 'agent':return {...base,type,config:{role:'coding',agent:'Coding agent',repo:'demo/hello-forgejo',branch:'main',prompt:'Work on {{issue.title}}',tools:['read_file','run_tests'],permissions:'branch-write',model:'default',runtime:'sandbox',timeoutMinutes:30,retry:{maxAttempts:3,delaySeconds:60},budget:5}};
 case 'checkpoint':return {...base,type,config:{subtype:'review',approvers:[{kind:'team',id:'platform'}],requiredCount:1,slaHours:24,onTimeout:'escalate'}};
 case 'condition':return {...base,type,config:{expression:'{{tests.passed}}',branches:['pass','fail'],defaultBranch:'fail'}};
 case 'fork':return {...base,type,config:{joinId:''}};
 case 'join':return {...base,type,config:{forkId:'',rule:'all',count:1}};
 case 'loop':return {...base,type,config:{maxAttempts:3,exitOutcome:'exhausted'}};
 case 'action':return {...base,type,config:{action:'notify',target:'in-app',template:'Workflow completed',production:false}};
 case 'wait':return {...base,type,config:{kind:'duration',seconds:60}};
 case 'subworkflow':return {...base,type,config:{workflowId:'ci',version:'latest'}};
 case 'end':return {...base,type,config:{outcome:'done'}};
 }
}
export function triggerSummary(trigger: import('@/types/workspace').Trigger):string {switch(trigger.type){case 'issue':return `Issue ${trigger.event}${trigger.issueType?` · ${trigger.issueType}`:''}${trigger.label?` · ${trigger.label}`:''}`;case 'schedule':return `${trigger.description} · ${trigger.timezone}`;case 'event':return `${trigger.event}${trigger.branch?` on ${trigger.branch}`:''}`;case 'chained':return `After ${trigger.workflowId} ${trigger.outcome}`;case 'manual':return 'Manual / on demand';}}
export function tidyWorkflow(d:WorkflowDefinition):WorkflowDefinition {
 const levels=new Map<string,number>();const roots=d.nodes.filter(n=>n.type==='trigger');roots.forEach(n=>levels.set(n.id,0));
 let frontier=roots.map(n=>n.id);while(frontier.length){const next:string[]=[];for(const id of frontier){for(const e of d.edges.filter(e=>e.source===id)){if(!levels.has(e.target)){levels.set(e.target,(levels.get(id)||0)+1);next.push(e.target);}}}frontier=next;}
 const lanes=new Map<number,number>();return {...d,nodes:d.nodes.map(n=>{const level=levels.get(n.id)??levels.size;const lane=lanes.get(level)||0;lanes.set(level,lane+1);return {...n,position:{x:level*280,y:lane*140}};})};
}
export function validateWorkflow(d:WorkflowDefinition,policy?:Policy):ValidationIssue[]{
 const issues:ValidationIssue[]=[];const add=(code:string,message:string,nodeId?:string,severity:'error'|'warning'='error',edgeId?:string)=>issues.push({id:`${code}-${nodeId||edgeId||issues.length}`,code,message,nodeId,severity,edgeId});
 const ids=new Set(d.nodes.map(n=>n.id));if(ids.size!==d.nodes.length)add('duplicate-id','Node identifiers must be unique.');
 const triggers=d.nodes.filter(n=>n.type==='trigger');if(!triggers.length)add('missing-trigger','Add at least one trigger.');if(!d.nodes.some(n=>n.type==='end'))add('missing-end','Add a terminal end node.');
 const seen=new Set<string>();const visit=(id:string)=>{if(seen.has(id))return;seen.add(id);d.edges.filter(e=>e.source===id).forEach(e=>visit(e.target));};triggers.forEach(n=>visit(n.id));
 for(const e of d.edges){if(!ids.has(e.source)||!ids.has(e.target))add('dangling-edge','Connection references a missing node.',undefined,'error',e.id);if(!e.outcome.trim())add('missing-outcome','Every edge needs an outcome.',e.source,'error',e.id);const source=d.nodes.find(n=>n.id===e.source),target=d.nodes.find(n=>n.id===e.target);if(e.sourcePort&&source&&!source.outputs.some(p=>p.id===e.sourcePort))add('missing-port','Source port does not exist.',source.id,'error',e.id);if(e.targetPort&&target&&!target.inputs.some(p=>p.id===e.targetPort))add('missing-port','Target port does not exist.',target.id,'error',e.id);const out=source?.outputs.find(p=>p.id===e.sourcePort),input=target?.inputs.find(p=>p.id===e.targetPort);if(out&&input&&out.type!==input.type)add('artifact-type','Connected artifact types must match.',target?.id,'error',e.id);}
 const ancestors=(id:string)=>{const result=new Set<string>();const walk=(target:string)=>{d.edges.filter(e=>e.target===target).forEach(e=>{if(!result.has(e.source)){result.add(e.source);walk(e.source);}});};walk(id);result.delete(id);return result;};
 for(const n of d.nodes){
  if(!seen.has(n.id))add('unreachable','Node is unreachable from any trigger.',n.id);
  const outgoing=d.edges.filter(e=>e.source===n.id);
  if(n.type!=='end'&&!outgoing.length)add('dead-end','Connect this node to the next step.',n.id);
  if(['agent','action','wait','subworkflow'].includes(n.type)&&!outgoing.some(e=>['failure','failed','timeout'].includes(e.outcome)))add('failure-path','No explicit failure or timeout path.',n.id,'warning');
  if(n.type==='loop'&&(!Number.isInteger(n.config.maxAttempts)||n.config.maxAttempts<1||n.config.maxAttempts>100))add('unbounded-loop','Loops must have 1–100 attempts.',n.id);
  if(n.type==='loop'&&!outgoing.some(e=>e.outcome===n.config.exitOutcome))add('loop-exit','Loop requires an exhaustion exit edge.',n.id);
  if(n.type==='checkpoint'&&(!n.config.approvers.length||n.config.requiredCount<1))add('missing-approvers','Configure eligible approvers and a positive approval count.',n.id);
  if(n.type==='join'&&!d.nodes.some(f=>f.id===n.config.forkId&&f.type==='fork'&&f.config.joinId===n.id))add('unmatched-join','Join needs a matching fork.',n.id);
  if(n.type==='fork'&&!d.nodes.some(j=>j.id===n.config.joinId&&j.type==='join'&&j.config.forkId===n.id))add('unmatched-fork','Fork needs a matching join.',n.id);
  if(n.type==='agent'&&(n.config.budget>d.budget||n.config.budget<=0))add('over-budget','Agent budget must be positive and within workflow budget.',n.id);
  const upstream=ancestors(n.id);const available=new Set([...d.variables.map(v=>v.name),...d.nodes.filter(x=>upstream.has(x.id)).flatMap(x=>x.outputs.map(p=>`${x.id}.${p.name}`))]);
  const text=n.type==='agent'?n.config.prompt:n.type==='condition'?n.config.expression:n.type==='action'?n.config.template:'';
  for(const match of text.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)){if(!available.has(match[1]!))add('undefined-variable',`Unknown or unavailable input: ${match[1]}`,n.id);}
  // Removing bounded loop nodes must leave an acyclic execution graph. Human
  // changes-requested edges are bounded by the explicit checkpoint SLA.
 }
 const visiting=new Set<string>(),done=new Set<string>();const cycle=(id:string):boolean=>{if(visiting.has(id))return true;if(done.has(id))return false;const n=d.nodes.find(n=>n.id===id);if(n?.type==='loop')return false;visiting.add(id);const found=d.edges.filter(e=>e.source===id&&e.outcome!=='changes requested').some(e=>cycle(e.target));visiting.delete(id);done.add(id);return found;};if(d.nodes.some(n=>cycle(n.id)))add('unbounded-cycle','Cycles must pass through an explicit bounded loop.');
 if(!Number.isFinite(d.budget)||d.budget<=0)add('invalid-budget','Workflow budget must be positive.');
 if(policy){
  // Check all entry-to-sensitive-step paths, not merely presence somewhere in graph.
  function bypass(target:string,subtype:'approve plan'|'review'|'approve deploy') {const visited=new Set<string>();const walk=(id:string):boolean=>{if(visited.has(id))return false;visited.add(id);if(id===target)return true;const n=d.nodes.find(n=>n.id===id);if(n?.type==='checkpoint'&&n.config.subtype===subtype){const eligible=n.config.requiredCount>=policy!.requiredCount&&policy!.requiredRoles.every(role=>n.config.approvers.some(a=>a.kind==='role'&&a.id===role));if(eligible)return false;}return d.edges.filter(e=>e.source===id).some(e=>walk(e.target));};return triggers.some(n=>walk(n.id));}
  for(const n of d.nodes){if(n.type==='agent'&&n.config.role==='coding'&&policy.planApproval&&bypass(n.id,'approve plan'))add('policy-plan',`${policy.name} requires plan approval on every route to coding.`,n.id);if(n.type==='action'&&n.config.action==='merge'&&policy.reviewRequired&&bypass(n.id,'review'))add('policy-review',`${policy.name} requires code review before merge.`,n.id);if(n.type==='action'&&n.config.production&&policy.productionApproval&&bypass(n.id,'approve deploy'))add('policy-deploy',`${policy.name} requires eligible release approval before production.`,n.id);}
 }
 return issues;
}
export function serializeWorkflow(d:WorkflowDefinition){return JSON.stringify(d,null,2);}
/** Strict shape checks at the import boundary; semantic errors remain editable. */
export function parseWorkflow(json:string):WorkflowDefinition {
 const d=JSON.parse(json) as WorkflowDefinition;
 if(!d||d.schemaVersion!==1||typeof d.id!=='string'||typeof d.name!=='string'||typeof d.description!=='string'||typeof d.teamId!=='string'||typeof d.policyId!=='string'||!['draft','published','archived'].includes(d.status)||!['standard','security','production'].includes(d.workType)||typeof d.budget!=='number'||!Array.isArray(d.nodes)||!Array.isArray(d.edges)||!Array.isArray(d.variables))throw Error('Invalid workflow definition (schema version 1 required).');
 for(const n of d.nodes){if(!n||!nodeTypes.includes(n.type)||typeof n.id!=='string'||typeof n.name!=='string'||!n.position||!Number.isFinite(n.position.x)||!Number.isFinite(n.position.y)||!Array.isArray(n.inputs)||!Array.isArray(n.outputs)||!n.config)throw Error('Invalid workflow node.');const shape=createNode(n.type);for(const key of Object.keys(shape.config)){if(!(key in n.config))throw Error(`Missing ${n.type} configuration: ${key}`);} }
 for(const e of d.edges){if(!e||typeof e.id!=='string'||typeof e.source!=='string'||typeof e.target!=='string'||typeof e.outcome!=='string'||!Array.isArray(e.artifacts))throw Error('Invalid workflow edge.');}
 return structuredClone(d);
}
export function diffVersions(before:WorkflowDefinition,after:WorkflowDefinition){const compare=<T extends {id:string}>(a:T[],b:T[])=>({added:b.filter(x=>!a.some(y=>y.id===x.id)).map(x=>x.id),removed:a.filter(x=>!b.some(y=>y.id===x.id)).map(x=>x.id),changed:b.filter(x=>a.some(y=>y.id===x.id&&JSON.stringify(y)!==JSON.stringify(x))).map(x=>x.id)});return {nodes:compare(before.nodes,after.nodes),edges:compare(before.edges,after.edges)};}
export function pinnedDefinition(versions:WorkflowVersion[],workflowId:string,version:number){return versions.find(v=>v.workflowId===workflowId&&v.version===version)?.definition;}
export function connect(source:string,target:string,outcome='success'):WorkflowEdge{return {id:crypto.randomUUID(),source,target,outcome,artifacts:[]};}
