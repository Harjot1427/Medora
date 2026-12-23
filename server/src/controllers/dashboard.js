import {Appointment,Patient,Doctor,Medicine,Invoice,LabOrder,Message,User,Clinic} from '../models/index.js';
import {fail} from '../middleware/auth.js';
import mongoose from 'mongoose';
export function today(){return new Intl.DateTimeFormat('en-CA',{timeZone:process.env.CLINIC_TIMEZONE||'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function shift(date,days){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
const percent=(current,previous)=>previous?Math.round((current-previous)/previous*100):null;
const sum=async filter=>(await Invoice.aggregate([{$match:filter},{$group:{_id:null,total:{$sum:'$totalAmount'}}}]))[0]?.total||0;
export async function dashboard(req,res){
 const now=today(),month=now.slice(0,7)+'-01',prior=new Date(month+'T12:00:00Z');prior.setUTCMonth(prior.getUTCMonth()-1);const prev=prior.toISOString().slice(0,10);
 const dayOfWeek=new Date(now+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'long',timeZone:'UTC'});
 const range=['7D','30D','6M','1Y'].includes(req.query.range)?req.query.range:'7D';
 const days=range==='7D'?7:range==='30D'?30:range==='6M'?183:365,start=shift(now,1-days);
 const previousStart=shift(start,-days),previousEnd=shift(start,-1),dateFilter={date:{$gte:start,$lte:now},status:{$ne:'Cancelled'}};
 const [all,old,activePatients,oldPatients,doctors,available,clinic,todayAppointments,monthCount,prevMonthCount,upcoming,revenue,prevRevenue,lowStock,pendingLab]=await Promise.all([
  Appointment.find(dateFilter).select('date type status patientId'),Appointment.countDocuments({date:{$gte:previousStart,$lte:previousEnd},status:{$ne:'Cancelled'}}),
  Patient.countDocuments(),Patient.countDocuments({createdAt:{$lt:new Date(month)}}),Doctor.countDocuments(),Doctor.countDocuments({status:'Active',$or:[{availabilityDays:dayOfWeek},{availabilityDays:{$size:0}}]}),Clinic.findOne({key:'clinic'}),
  Appointment.countDocuments({date:now,status:{$ne:'Cancelled'}}),Appointment.countDocuments({date:{$gte:month,$lte:now},status:{$ne:'Cancelled'}}),Appointment.countDocuments({date:{$gte:prev,$lt:month},status:{$ne:'Cancelled'}}),
  Appointment.find({date:now}).sort({timeSlot:1}).populate('patientId doctorId').limit(8),
  sum({paymentStatus:'Paid',paymentDate:{$gte:new Date(month),$lt:new Date(shift(now,1))}}),sum({paymentStatus:'Paid',paymentDate:{$gte:new Date(prev),$lt:new Date(month)}}),
  Medicine.countDocuments({$expr:{$lte:['$quantity','$lowStockThreshold']}}),LabOrder.countDocuments({sampleStatus:{$ne:'Completed'}})
 ]);
 const buckets=new Map(),step=days>100?'month':days===30?'week':'day';
 for(let i=0;i<days;i++){const date=shift(start,i),key=step==='month'?date.slice(0,7):step==='week'?shift(start,Math.floor(i/7)*7):date;if(!buckets.has(key))buckets.set(key,{date:key,appointments:0,visits:0,patients:new Set()});}
 const breakdown=['Consultation','Follow-up','Lab Test','Emergency'].map(name=>({name,value:0}));
 for(const a of all){const idx=Math.round((Date.parse(a.date)-Date.parse(start))/86400000),key=step==='month'?a.date.slice(0,7):step==='week'?shift(start,Math.floor(idx/7)*7):a.date;const b=buckets.get(key);if(b){b.appointments++;if(a.status==='Completed')b.patients.add(String(a.patientId));}const t=breakdown.find(x=>x.name===a.type);if(t)t.value++;}
 const trend=[...buckets.values()].map(({date,appointments,patients})=>({date,appointments,visits:patients.size}));
 res.json({today:now,stats:{todayAppointments,monthCount,appointmentsTrend:percent(monthCount,prevMonthCount),activePatients,patientTrend:percent(activePatients,oldPatients),revenue:req.user.role==='Doctor'?null:revenue,revenueTrend:req.user.role==='Doctor'?null:percent(revenue,prevRevenue),availableDoctors:available,totalDoctors:doctors,freeBeds:(clinic?.totalBeds??40)-(clinic?.occupiedBeds??0),totalBeds:clinic?.totalBeds??40},trend,breakdown,upcoming,lowStock,pendingLab,rangeTrend:percent(all.length,old)});
}
export async function notifications(req,res){
 const now=today(),soon=shift(now,30);
 const [pending,low,expiry,lab,unread]=await Promise.all([Appointment.countDocuments({status:'Pending',date:{$gte:now}}),Medicine.countDocuments({$expr:{$lte:['$quantity','$lowStockThreshold']}}),Medicine.countDocuments({expiryDate:{$lte:soon}}),LabOrder.countDocuments({sampleStatus:{$ne:'Completed'}}),Message.countDocuments({recipientId:req.user._id,readAt:null})]);
 res.json([{id:'appointments',count:pending,title:'Appointments awaiting confirmation',path:'/appointments'},{id:'stock',count:low,title:'Medicines below stock threshold',path:'/pharmacy'},{id:'expiry',count:expiry,title:'Medicines expiring within 30 days or expired',path:'/pharmacy'},{id:'lab',count:lab,title:'Lab orders awaiting completion',path:'/lab'},{id:'messages',count:unread,title:'Unread staff messages',path:'/messages'}].filter(n=>n.count>0));
}
export async function appointmentCounts(req,res){
 const grouped=await Appointment.aggregate([{$group:{_id:'$status',count:{$sum:1}}}]);const counts=Object.fromEntries(grouped.map(g=>[g._id,g.count]));res.json({All:grouped.reduce((a,b)=>a+b.count,0),Confirmed:counts.Confirmed||0,Pending:counts.Pending||0,Cancelled:counts.Cancelled||0,Completed:counts.Completed||0});
}
export async function search(req,res){
 const q=typeof req.query.q==='string'?req.query.q.trim().slice(0,80):'';if(!q)return res.json([]);
 const rx=new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i');
 const [patients,doctors,medicines]=await Promise.all([Patient.find({fullName:rx}).select('fullName').limit(5),Doctor.find({fullName:rx}).select('fullName specialty').limit(5),Medicine.find({name:rx}).select('name').limit(5)]);
 res.json([...patients.map(x=>({id:x._id,title:x.fullName,type:'Patient',path:'/patients/'+x._id})),...doctors.map(x=>({id:x._id,title:x.fullName,type:'Doctor',path:'/doctors?q='+encodeURIComponent(x.fullName)})),...medicines.map(x=>({id:x._id,title:x.name,type:'Medicine',path:'/pharmacy?q='+encodeURIComponent(x.name)}))]);
}
export async function staff(req,res){res.json(await User.find({_id:{$ne:req.user._id}}).select('name email role avatar').sort({name:1}));}
export async function conversations(req,res){
 const me=req.user._id;const messages=await Message.find({$or:[{senderId:me},{recipientId:me}]}).sort({createdAt:-1}).populate('senderId recipientId','name email role avatar').limit(500);
 const result=new Map();
 for(const m of messages){const other=String(m.senderId?._id)===String(me)?m.recipientId:m.senderId;if(!other)continue;const key=String(other._id);if(!result.has(key))result.set(key,{user:other,last:m.body,at:m.createdAt,unread:0});if(String(m.recipientId?._id)===String(me)&&!m.readAt)result.get(key).unread++;}
 res.json([...result.values()]);
}
export async function getMessages(req,res){
 const other=req.params.id;if(!mongoose.isValidObjectId(other))fail(400,'Invalid user.');
 const me=req.user._id;await Message.updateMany({senderId:other,recipientId:me,readAt:null},{$set:{readAt:new Date()}});
 const msgs=await Message.find({$or:[{senderId:me,recipientId:other},{senderId:other,recipientId:me}]}).sort({createdAt:-1}).limit(200);
 res.json(msgs.reverse());
}
export async function sendMessage(req,res){
 const other=req.params.id;if(!mongoose.isValidObjectId(other)||String(req.user._id)===other||!await User.exists({_id:other}))fail(400,'Select a valid staff member.');
 if(typeof req.body.body!=='string'||!req.body.body.trim()||req.body.body.length>2000)fail(400,'Message must contain 1–2000 characters.');
 res.status(201).json(await Message.create({senderId:req.user._id,recipientId:other,body:req.body.body}));
}
export async function resourceSummary(req,res){
 const type=req.params.type;
 if(type==='pharmacy'){
  const todayDate=today(),soon=shift(todayDate,30);
  const stats=await Medicine.aggregate([{$group:{_id:null,total:{$sum:1},low:{$sum:{$cond:[{$lte:['$quantity','$lowStockThreshold']},1,0]}},expiring:{$sum:{$cond:[{$lte:['$expiryDate',soon]},1,0]}},value:{$sum:{$multiply:['$quantity','$unitPrice']}}}}]);
  return res.json({...{total:0,low:0,expiring:0,value:0},...stats[0],categories:await Medicine.distinct('category')});
 }
 if(type==='billing'){
  if(req.user.role==='Doctor')fail(403,'You do not have permission for this action.');
  const rows=await Invoice.aggregate([{$group:{_id:'$paymentStatus',total:{$sum:'$totalAmount'}}}]);
  const result={Paid:0,Pending:0,Overdue:0,total:0};for(const r of rows){result[r._id]=r.total;result.total+=r.total;}return res.json(result);
 }
 if(type==='lab'){const rows=await LabOrder.aggregate([{$group:{_id:'$sampleStatus',total:{$sum:1}}}]);return res.json({Pending:0,'In Progress':0,Completed:0,...Object.fromEntries(rows.map(r=>[r._id,r.total]))});}
 if(type==='doctors')return res.json({specialties:await Doctor.distinct('specialty')});
 fail(404,'Summary not found.');
}
