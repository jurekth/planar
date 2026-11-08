import { createContext, useContext, useState, type Dispatch, type SetStateAction, type ReactNode } from 'react';
import * as fixtures from './workspace';
import { useMockMode } from './mode';
import type { Activity, AttentionItem, Automation, AutomationRun, Member, NotificationPreferences, Team } from '@/types/workspace';
type Store = { mock:boolean; teamId:string; setTeamId:Dispatch<SetStateAction<string>>; userId:string; setUserId:Dispatch<SetStateAction<string>>; currentUser:Member; members:Member[]; setMembers:Dispatch<SetStateAction<Member[]>>; teams:Team[]; setTeams:Dispatch<SetStateAction<Team[]>>; attention:AttentionItem[]; setAttention:Dispatch<SetStateAction<AttentionItem[]>>; activities:Activity[]; setActivities:Dispatch<SetStateAction<Activity[]>>; automations:Automation[]; setAutomations:Dispatch<SetStateAction<Automation[]>>; automationRuns:AutomationRun[]; setAutomationRuns:Dispatch<SetStateAction<AutomationRun[]>>; notifications:NotificationPreferences[]; setNotifications:Dispatch<SetStateAction<NotificationPreferences[]>>; paused:boolean; setPaused:Dispatch<SetStateAction<boolean>> };
const Context=createContext<Store|null>(null);
/** Mock mutations are React state only. No endpoint is called or implied. */
export function WorkspaceProvider({children}:{children:ReactNode}) {
 const mock=useMockMode();
 const [teamId,setTeamId]=useState('all'); const [userId,setUserId]=useState('maya');
 const [members,setMembers]=useState(fixtures.members); const [teams,setTeams]=useState(fixtures.teams);
 const [attention,setAttention]=useState(fixtures.attention); const [activities,setActivities]=useState(fixtures.activities);
 const [automations,setAutomations]=useState(fixtures.automations); const [automationRuns,setAutomationRuns]=useState(fixtures.automationRuns);
 const [notifications,setNotifications]=useState(fixtures.notifications); const [paused,setPaused]=useState(false);
 return <Context.Provider value={{mock,teamId,setTeamId,userId,setUserId,currentUser:members.find(m=>m.id===userId)!,members:mock?members:[],setMembers,teams:mock?teams:[],setTeams,attention:mock?attention:[],setAttention,activities:mock?activities:[],setActivities,automations:mock?automations:[],setAutomations,automationRuns:mock?automationRuns:[],setAutomationRuns,notifications:mock?notifications:[],setNotifications,paused,setPaused}}>{children}</Context.Provider>;
}
export function useWorkspace(){const value=useContext(Context);if(!value)throw Error('WorkspaceProvider missing');return value;}
