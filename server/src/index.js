import 'dotenv/config';
import mongoose from 'mongoose';
import {makeApp} from './app.js';
if(!process.env.JWT_SECRET||process.env.JWT_SECRET.length<32)throw Error('Set JWT_SECRET to at least 32 characters in .env.');
if(!process.env.MONGODB_URI)throw Error('Set MONGODB_URI in .env.');
try{await mongoose.connect(process.env.MONGODB_URI);console.log('MongoDB connected');makeApp().listen(process.env.PORT||5000,()=>console.log('Medora API running on port '+(process.env.PORT||5000)));}catch(e){console.error('Startup failed:',e.message);process.exit(1);}
