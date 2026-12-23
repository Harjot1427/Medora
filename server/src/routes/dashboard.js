import {Router} from 'express';
import {asyncHandler as h} from '../middleware/auth.js';
import * as c from '../controllers/dashboard.js';
const r=Router();
r.get('/dashboard',h(c.dashboard));r.get('/notifications',h(c.notifications));r.get('/appointment-counts',h(c.appointmentCounts));r.get('/search',h(c.search));
r.get('/summary/:type',h(c.resourceSummary));
r.get('/staff',h(c.staff));r.get('/messages',h(c.conversations));r.get('/messages/:id',h(c.getMessages));r.post('/messages/:id',h(c.sendMessage));
export default r;
