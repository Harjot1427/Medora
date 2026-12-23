import mongoose from 'mongoose';
const {Schema, model}=mongoose;
const ref=(name,required=true)=>({type:Schema.Types.ObjectId,ref:name,required});
const str=(required=false,maxlength=200)=>({type:String,trim:true,required,maxlength});
const num=(min=0)=>({type:Number,min,required:true});
const choice=(values,def)=>({type:String,enum:values,default:def,required:true});
const opts={timestamps:true};
export const User=model('User',new Schema({
 name:str(true,100),email:{...str(true,150),lowercase:true,unique:true},password:{type:String,required:true,select:false},role:choice(['Admin','Doctor','Receptionist'],'Receptionist'),avatar:str(),tokenVersion:{type:Number,default:0,select:false}
},opts));
export const Patient=model('Patient',new Schema({
 fullName:str(true,100),age:{...num(),max:130},gender:choice(['Male','Female','Other','Prefer not to say'],'Prefer not to say'),phone:str(true,30),email:str(),address:str(false,400),bloodGroup:choice(['A+','A-','B+','B-','AB+','AB-','O+','O-','Unknown'],'Unknown'),allergies:str(false,1000),medicalNotes:str(false,2000),prescriptions:[{medication:str(true),dosage:str(true),instructions:str(false,1000),date:{type:Date,default:Date.now},doctorId:ref('User',false)}]
},opts));
export const Doctor=model('Doctor',new Schema({
 fullName:str(true,100),specialty:str(true),email:str(),phone:str(true,30),consultationFee:num(),availabilityDays:[{type:String,enum:['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']}],status:choice(['Active','On Leave','Inactive'],'Active'),avatar:str(),userId:{...ref('User',false),unique:true,sparse:true}
},opts));
const appointmentSchema=new Schema({
 patientId:ref('Patient'),doctorId:ref('Doctor'),department:str(true),date:{...str(true,10),match:/^\d{4}-\d{2}-\d{2}$/},timeSlot:{...str(true,5),match:/^([01]\d|2[0-3]):[0-5]\d$/},type:choice(['Consultation','Follow-up','Lab Test','Emergency'],'Consultation'),status:choice(['Confirmed','Pending','Completed','Cancelled'],'Pending'),notes:str(false,2000),slotKey:{type:String,unique:true,sparse:true}
},opts);
appointmentSchema.pre('validate',function(){this.slotKey=this.status==='Cancelled'?undefined:`${this.doctorId}:${this.date}:${this.timeSlot}`});
appointmentSchema.index({date:1,status:1});
export const Appointment=model('Appointment',appointmentSchema);
export const Medicine=model('Medicine',new Schema({
 name:str(true),category:str(true),batchNumber:str(true),quantity:num(),unitPrice:num(),expiryDate:{...str(true,10),match:/^\d{4}-\d{2}-\d{2}$/},status:choice(['Active','Inactive'],'Active'),lowStockThreshold:{type:Number,min:0,default:10}
},opts));
export const Invoice=model('Invoice',new Schema({
 invoiceNumber:{...str(true),unique:true},patientId:ref('Patient'),appointmentId:ref('Appointment',false),items:[{description:str(true),quantity:{...num(1),validate:Number.isInteger},unitPrice:num()}],totalAmount:num(),paymentStatus:choice(['Paid','Pending','Overdue'],'Pending'),paymentMethod:choice(['Cash','Card','UPI','Insurance','Bank Transfer','Unpaid'],'Unpaid'),paymentDate:Date,dueDate:{...str(true,10),match:/^\d{4}-\d{2}-\d{2}$/}
},opts));
export const LabOrder=model('LabOrder',new Schema({
 patientId:ref('Patient'),doctorId:ref('Doctor'),testName:str(true),sampleStatus:choice(['Pending','In Progress','Completed'],'Pending'),reportNotes:str(false,5000),date:{...str(true,10),match:/^\d{4}-\d{2}-\d{2}$/}
},opts));
export const Message=model('Message',new Schema({
 senderId:ref('User'),recipientId:ref('User'),body:str(true,2000),readAt:Date
},opts));
Message.schema.index({recipientId:1,createdAt:-1});
export const Clinic=model('Clinic',new Schema({
 key:{type:String,unique:true,default:'clinic'},name:{...str(true),default:'Medora Medical Center'},address:str(false,400),phone:str(),email:str(),currency:choice(['INR','USD','GBP','EUR'],'INR'),totalBeds:{type:Number,min:0,default:40},occupiedBeds:{type:Number,min:0,default:12}
},opts));
