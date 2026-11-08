import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, CircleDot, FolderKanban, Search } from 'lucide-react';
import { api } from '@/api/client';
import { Dialog } from './dialog';
export function CommandPalette({ onClose }: { onClose: () => void }) {
  const [search, setSearch] = useState('');
  const [active, setActive] = useState(0);
  const container = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const projects = useQuery({ queryKey: ['repositories'], queryFn: async ({ signal }) => { const {data,error,response} = await api.GET('/user/repos', { params:{query:{limit:50,order_by:'recentupdate'}}, signal }); if (!response.ok || error || !data) throw Error('Could not load projects.'); return data; }, retry:1 });
  useEffect(() => { setActive(0); }, [search]);
  useEffect(() => { container.current?.querySelectorAll<HTMLElement>('[data-command]')[active]?.scrollIntoView({block:'nearest'}); }, [active]);
  const matches = projects.data?.filter(p => `${p.name} ${p.owner?.login} ${p.description}`.toLowerCase().includes(search.toLowerCase()));
  return <Dialog title="Search and commands" onClose={onClose} className="command-dialog"><div className="command-input"><Search/><input autoFocus value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search projects or jump to…" aria-label="Search commands" role="combobox" aria-expanded="true" aria-controls="command-results" aria-activedescendant={`command-${active}`} onKeyDown={e=>{const commands=container.current?.querySelectorAll<HTMLElement>('[data-command]');const length=commands?.length||0;if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setActive(a=>(a+(e.key==='ArrowDown'?1:-1)+length)%Math.max(length,1));}if(e.key==='Enter'){e.preventDefault();commands?.[active]?.click();}}}/><kbd>Esc</kbd></div><div ref={container} id="command-results" role="listbox" className="command-results"><p className="menu-label">Navigation</p>{(!search || 'all projects'.includes(search.toLowerCase()))&&<button id="command-0" data-command role="option" aria-selected={active===0} onClick={()=>{void navigate({to:'/'});onClose();}}><FolderKanban/>All projects<ArrowUpRight className="ml-auto"/></button>}<p className="menu-label">Projects</p>{projects.isPending?<p className="menu-message" role="status">Loading projects…</p>:projects.isError?<button onClick={()=>void projects.refetch()}>Search unavailable. Retry</button>:matches?.length===0?<p className="menu-message">No projects match “{search}”</p>:matches?.map((p,i)=>p.owner?.login&&p.name&&<Link id={`command-${i+(!search||'all projects'.includes(search.toLowerCase())?1:0)}`} key={p.id} data-command role="option" aria-selected={active===i+(!search||'all projects'.includes(search.toLowerCase())?1:0)} to="/$owner/$repo" params={{owner:p.owner.login,repo:p.name}} onClick={onClose}><CircleDot/><span>{p.name}<small>{p.owner.login}</small></span></Link>)}</div><footer className="command-footer"><span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span><span><kbd>↵</kbd> Open</span></footer></Dialog>;
}
