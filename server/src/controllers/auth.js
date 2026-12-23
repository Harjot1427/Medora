import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {User,Clinic} from '../models/index.js';
import {fail} from '../middleware/auth.js';
export const publicUser=u=>({id:String(u._id),name:u.name,email:u.email,role:u.role,avatar:u.avatar});
const cookieOptions = () => ({
  httpOnly: true,
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: 8 * 60 * 60 * 1000
});function session(res,user){res.cookie('medora_session',jwt.sign({sub:String(user._id),ver:user.tokenVersion??0},process.env.JWT_SECRET,{algorithm:'HS256',expiresIn:'8h'}),cookieOptions());return res.json({user:publicUser(user)});}
export async function login(req,res){
 const user=await User.findOne({email:req.body.email.toLowerCase()}).select('+password +tokenVersion');
 if(!user||!await bcrypt.compare(req.body.password,user.password))fail(401,'Invalid email or password.');
 session(res,user);
}
export async function register(req,res){
 const {name,email,password,code}=req.body;
 if(!process.env.REGISTRATION_CODE||code!==process.env.REGISTRATION_CODE)fail(403,'A valid staff registration code is required.');
 const user=await User.create({name,email,password:await bcrypt.hash(password,12),role:'Receptionist'});
 res.status(201);session(res,user);
}
export function logout(req,res){const {maxAge,...opts}=cookieOptions();res.clearCookie('medora_session',opts).json({message:'Signed out'});}
export function me(req,res){res.json({user:publicUser(req.user)});}
export async function updateAccount(req,res){
 const user=req.user;user.name=req.body.name?.trim()||user.name;
 if(req.body.email)user.email=req.body.email.toLowerCase();
 if(req.body.newPassword){
  const auth=await User.findById(user._id).select('+password');
  if(!await bcrypt.compare(req.body.currentPassword||'',auth.password))fail(400,'Current password is incorrect.');
  if(req.body.newPassword.length<8||req.body.newPassword.length>72)fail(400,'Password must contain 8–72 characters.');
  user.password=await bcrypt.hash(req.body.newPassword,12);user.tokenVersion++;
 }
 await user.save();session(res,user);
}
export async function getClinic(req,res){res.json(await Clinic.findOneAndUpdate({key:'clinic'},{$setOnInsert:{key:'clinic'}},{upsert:true,new:true,setDefaultsOnInsert:true}));}
export async function updateClinic(req,res){
 const {name,address,phone,email,currency,totalBeds,occupiedBeds}=req.body;
 if(occupiedBeds>totalBeds)fail(400,'Occupied beds cannot exceed total beds.');
 const clinic=await Clinic.findOneAndUpdate({key:'clinic'},{$set:{name,address,phone,email,currency,totalBeds,occupiedBeds}},{upsert:true,new:true,runValidators:true});res.json(clinic);
}
export async function addStaff(req,res){
 const {name,email,password,role}=req.body;
 const user=await User.create({name,email,password:await bcrypt.hash(password,12),role});res.status(201).json(publicUser(user));
}
