import mongoose from 'mongoose';
import {Appointment,Doctor,Patient,Medicine,Invoice,LabOrder,User} from '../models/index.js';
import {fail} from '../middleware/auth.js';
import {randomUUID} from 'node:crypto';
export const resources={
 patients:{model:Patient,fields:['fullName','age','gender','phone','email','address','bloodGroup','allergies','medicalNotes'],search:['fullName','phone','email'],filters:['gender','bloodGroup']},
 doctors:{model:Doctor,fields:['fullName','specialty','email','phone','consultationFee','availabilityDays','status','avatar','userId'],search:['fullName','specialty','email','phone'],filters:['specialty','status']},
 appointments:{model:Appointment,fields:['patientId','doctorId','department','date','timeSlot','type','status','notes'],search:['department','type','notes'],filters:['status','date','doctorId','patientId','department','type'],populate:['patientId','doctorId']},
 pharmacy:{model:Medicine,fields:['name','category','batchNumber','quantity','unitPrice','expiryDate','status','lowStockThreshold'],search:['name','category','batchNumber'],filters:['category','status']},
 billing:{model:Invoice,fields:['patientId','appointmentId','items','paymentStatus','paymentMethod','dueDate'],search:['invoiceNumber'],filters:['paymentStatus','patientId'],populate:['patientId','appointmentId']},
 lab:{model:LabOrder,fields:['patientId','doctorId','testName','sampleStatus','reportNotes','date'],search:['testName','reportNotes'],filters:['sampleStatus','patientId','doctorId','date'],populate:['patientId','doctorId']}
};
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const isDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const fields=(meta,body)=>Object.fromEntries(meta.fields.filter(k=>Object.hasOwn(body,k)).map(k=>[k,body[k]]));
function populate(query,meta){for(const key of meta.populate||[])query.populate(key);return query;}
async function requireRef(Model,id,label){if(!mongoose.isValidObjectId(id)||!await Model.exists({_id:id}))fail(400,`Select a valid ${label}.`);}
async function check(meta,doc,previous={}){
 for(const key of ['date','expiryDate','dueDate'])if(doc[key]&&!isDate(doc[key]))fail(400,`Invalid ${key}.`);
 if(doc.patientId)await requireRef(Patient,doc.patientId,'patient');
 if(doc.doctorId)await requireRef(Doctor,doc.doctorId,'doctor');
 if(meta.model===Doctor&&doc.userId){await requireRef(User,doc.userId,'user');if(!await User.exists({_id:doc.userId,role:'Doctor'}))fail(400,'The account must have the Doctor role.');}
 if(meta.model===Appointment){
  const changed=!previous._id||previous.status==='Cancelled'||['doctorId','date','timeSlot'].some(k=>String(doc[k])!==String(previous[k]));
  if(changed&&doc.status!=='Cancelled'){
   const dr=await Doctor.findById(doc.doctorId);
   if(dr.status!=='Active')fail(409,'The doctor is not currently available.');
   const day=new Date(doc.date+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'long',timeZone:'UTC'});
   if(dr.availabilityDays.length&&!dr.availabilityDays.includes(day))fail(409,`Doctor is not scheduled on ${day}.`);
  }
  const dr=await Doctor.findById(doc.doctorId);doc.department=dr.specialty;
 }
 if(meta.model===Invoice){
  if(doc.appointmentId){const a=await Appointment.findById(doc.appointmentId);if(!a||String(a.patientId)!==String(doc.patientId))fail(400,'The appointment must belong to the selected patient.');}
  if(!Array.isArray(doc.items)||!doc.items.length||doc.items.length>100)fail(400,'Add at least one valid invoice item.');
  doc.totalAmount=Math.round(doc.items.reduce((sum,i)=>{if(!i.description?.trim()||!Number.isInteger(Number(i.quantity))||Number(i.quantity)<1||!Number.isFinite(Number(i.unitPrice))||Number(i.unitPrice)<0)fail(400,'Invalid invoice item.');return sum+Number(i.quantity)*Number(i.unitPrice);},0)*100)/100;
  if(doc.paymentStatus==='Paid'){if(!doc.paymentMethod||doc.paymentMethod==='Unpaid')fail(400,'Select a payment method.');if(!doc.paymentDate)doc.paymentDate=new Date();}else{doc.paymentDate=undefined;doc.paymentMethod='Unpaid';}
 }
}
export const list=meta=>async(req,res)=>{
 const filter={};
 for(const k of meta.filters)if(typeof req.query[k]==='string'&&req.query[k])filter[k]=req.query[k];
 if(typeof req.query.q==='string'&&req.query.q.trim()){
  const regex=new RegExp(esc(req.query.q.trim().slice(0,100)),'i');
  const ors=meta.search.map(k=>({[k]:regex}));
  if(meta.populate?.includes('patientId'))ors.push({patientId:{$in:(await Patient.find({fullName:regex}).select('_id')).map(x=>x._id)}});
  if(meta.populate?.includes('doctorId'))ors.push({doctorId:{$in:(await Doctor.find({fullName:regex}).select('_id')).map(x=>x._id)}});
  filter.$or=ors;
 }
 const page=Math.max(1,parseInt(req.query.page)||1),limit=Math.min(500,Math.max(1,parseInt(req.query.limit)||10));
 const sort=meta.model===Appointment?{date:-1,timeSlot:1}:{createdAt:-1};
 const [data,total]=await Promise.all([populate(meta.model.find(filter).sort(sort).skip((page-1)*limit).limit(limit),meta),meta.model.countDocuments(filter)]);
 res.json({data,total,page,pages:Math.max(1,Math.ceil(total/limit))});
};
export const get=meta=>async(req,res)=>{const doc=await populate(meta.model.findById(req.params.id),meta);if(!doc)fail(404,'Record not found.');res.json(doc);};
export const create=meta=>async(req,res)=>{
 const payload=fields(meta,req.body);
 if(meta.model===Invoice)payload.invoiceNumber='INV-'+randomUUID().slice(0,8).toUpperCase();
 const doc=new meta.model(payload);await check(meta,doc);await doc.save();res.status(201).json(await populate(meta.model.findById(doc._id),meta));
};
export const update=meta=>async(req,res)=>{
 const doc=await meta.model.findById(req.params.id);if(!doc)fail(404,'Record not found.');
 let payload=fields(meta,req.body);
 if(req.user.role==='Doctor'&&meta.model===Appointment)payload=Object.fromEntries(Object.entries(payload).filter(([k])=>['status','notes'].includes(k)));
 const previous=doc.toObject();Object.assign(doc,payload);await check(meta,doc,previous);await doc.save();res.json(await populate(meta.model.findById(doc._id),meta));
};
export const remove=meta=>async(req,res)=>{
 const id=req.params.id;if(!mongoose.isValidObjectId(id))fail(400,'Invalid record.');
 if(meta.model===Patient&&await Promise.any([Appointment,Invoice,LabOrder].map(async m=>{if(await m.exists({patientId:id}))return true;throw Error();})).catch(()=>false))fail(409,'Patient has related records and cannot be deleted.');
 if(meta.model===Doctor&&await Promise.any([Appointment,LabOrder].map(async m=>{if(await m.exists({doctorId:id}))return true;throw Error();})).catch(()=>false))fail(409,'Doctor has related records and cannot be deleted.');
 if(meta.model===Appointment&&await Invoice.exists({appointmentId:id}))fail(409,'Appointment has an invoice and cannot be deleted.');
 if(!await meta.model.findByIdAndDelete(id))fail(404,'Record not found.');res.status(204).end();
};
export async function patientHistory(req,res){
 const patient=await Patient.findById(req.params.id);if(!patient)fail(404,'Patient not found.');
 const [appointments,invoices,lab]=await Promise.all([Appointment.find({patientId:patient._id}).populate('doctorId').sort({date:-1}),req.user.role==='Doctor'?Invoice.find({patientId:patient._id}).select('invoiceNumber totalAmount paymentStatus dueDate'):Invoice.find({patientId:patient._id}),LabOrder.find({patientId:patient._id}).populate('doctorId')]);
 res.json({patient,appointments,invoices,lab});
}
export async function prescribe(req,res){
 const p=await Patient.findById(req.params.id);if(!p)fail(404,'Patient not found.');
 const {medication,dosage,instructions}=req.body;p.prescriptions.push({medication,dosage,instructions,doctorId:req.user._id});await p.save();res.status(201).json(p);
}
