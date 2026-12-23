import axios from 'axios';
export const api=axios.create({baseURL:import.meta.env.VITE_API_URL||'/api',withCredentials:true,timeout:15000});
export const errorText=e=>e?.response?.data?.message||e?.message||'Something went wrong.';
export const get=async(path,params)=> (await api.get(path,{params})).data;
export const put=async(path,data,id)=> (await (id?api.patch(path+'/'+id,data):api.post(path,data))).data;
export const localDate=()=>new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const formatDate=(date,opts={day:'numeric',month:'short',year:'numeric'})=>date?new Date(String(date).length===10?date+'T12:00:00':date).toLocaleDateString('en-IN',opts):'—';
export const formatTime=t=>{if(!t)return '—';const [h,m]=t.split(':').map(Number);return (h%12||12)+':'+String(m).padStart(2,'0')+' '+(h>=12?'PM':'AM');};
export const currency=(n,code='INR')=>new Intl.NumberFormat('en-IN',{style:'currency',currency:code,minimumFractionDigits:0,maximumFractionDigits:2}).format(n||0);
