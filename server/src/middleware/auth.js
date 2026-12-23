import jwt from 'jsonwebtoken';
import {User} from '../models/index.js';
export const asyncHandler=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
export function fail(status,message){const err=new Error(message);err.status=status;throw err;}
export const authenticate=asyncHandler(async(req,res,next)=>{
 const token=req.cookies.medora_session;if(!token) fail(401,'Please sign in.');
 let claims;try{claims=jwt.verify(token,process.env.JWT_SECRET,{algorithms:['HS256']});}catch{fail(401,'Session expired. Please sign in again.');}
 const user=await User.findById(claims.sub).select('+tokenVersion');
 if(!user||user.tokenVersion!==claims.ver)fail(401,'Session expired. Please sign in again.');
 req.user=user;next();
});
export const allow=(...roles)=>(req,res,next)=>roles.includes(req.user.role)?next():next(Object.assign(new Error('You do not have permission for this action.'),{status:403}));
export function errorHandler(err,req,res,next){
 if(res.headersSent)return next(err);
 const status=err.status|| (err.code===11000?409:err.name==='ValidationError'||err.name==='CastError'?400:500);
 let message=status===500?'Something went wrong. Please try again.':err.message;
 if(err.code===11000)message=err.keyPattern?.slotKey?'This doctor already has an appointment at that time.':'A record with this value already exists.';
 if(status===500)console.error(err);
 res.status(status).json({message});
}
