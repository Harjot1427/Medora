import React,{createContext,useContext,useEffect,useState,useCallback,useRef} from 'react';
import {api,get,errorText} from './api';
import {CheckCircle2,AlertCircle,X} from 'lucide-react';
const Auth=createContext(),Toast=createContext(),Clinic=createContext(),Refresh=createContext();
export function Providers({children}){
 const [user,setUser]=useState(null),[loading,setLoading]=useState(true),[toasts,setToasts]=useState([]),[clinic,setClinic]=useState({name:'Medora Medical Center',currency:'INR'}),[revision,setRevision]=useState(0);
 const id=useRef(0);
 const toast=useCallback((message,type='success')=>{const n=++id.current;setToasts(a=>[...a,{id:n,message,type}]);setTimeout(()=>setToasts(a=>a.filter(t=>t.id!==n)),4800);},[]);
 const refresh=useCallback(()=>setRevision(v=>v+1),[]);
 useEffect(()=>{let active=true;get('/auth/me').then(d=>{if(active)setUser(d.user)}).catch(()=>{}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[]);
 useEffect(()=>{const interceptor=api.interceptors.response.use(r=>r,e=>{if(e.response?.status===401&&!e.config.url.includes('/auth/login')&&!e.config.url.includes('/auth/me'))setUser(null);return Promise.reject(e)});return()=>api.interceptors.response.eject(interceptor)},[]);
 useEffect(()=>{if(user)get('/auth/clinic').then(setClinic).catch(()=>{});},[user,revision]);
 const logout=async()=>{try{await api.post('/auth/logout');setUser(null);toast('Signed out successfully')}catch(e){toast(errorText(e),'error')}};
 return <Auth.Provider value={{user,setUser,loading,logout}}><Clinic.Provider value={{clinic,setClinic}}><Toast.Provider value={toast}><Refresh.Provider value={{revision,refresh}}>{children}<div className="toast-stack" aria-live="polite">{toasts.map(t=><div className={'toast '+t.type} key={t.id}>{t.type==='error'?<AlertCircle size={20}/>:<CheckCircle2 size={20}/>}<span>{t.message}</span><button aria-label="Dismiss notification" onClick={()=>setToasts(a=>a.filter(x=>x.id!==t.id))}><X size={16}/></button></div>)}</div></Refresh.Provider></Toast.Provider></Clinic.Provider></Auth.Provider>
}
export const useAuth=()=>useContext(Auth),useToast=()=>useContext(Toast),useClinic=()=>useContext(Clinic),useRefresh=()=>useContext(Refresh);
export function useData(path,params={},enabled=true){
 const {revision}=useRefresh(),[data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[retry,setRetry]=useState(0);const key=JSON.stringify(params);
 useEffect(()=>{if(!enabled){setLoading(false);return;}let live=true;setLoading(true);setError('');get(path,JSON.parse(key)).then(d=>{if(live)setData(d)}).catch(e=>{if(live)setError(errorText(e))}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[path,key,revision,retry,enabled]);
 return {data,loading,error,reload:()=>setRetry(v=>v+1)};
}
