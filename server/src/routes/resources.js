import {Router} from 'express';
import {allow,asyncHandler as h} from '../middleware/auth.js';
import * as c from '../controllers/resources.js';
const router=Router();
const all=['Admin','Doctor','Receptionist'],desk=['Admin','Receptionist'];
const perms={
 patients:[all,desk,desk,['Admin']],doctors:[all,['Admin'],['Admin'],['Admin']],
 appointments:[all,desk,all,['Admin']],pharmacy:[all,desk,desk,['Admin']],
 billing:[desk,desk,desk,['Admin']],lab:[all,all,all,['Admin']]
};
router.get('/patients/:id/history',allow(...all),h(c.patientHistory));
router.post('/patients/:id/prescriptions',allow('Admin','Doctor'),h(c.prescribe));
for(const [key,meta] of Object.entries(c.resources)){
 const [read,create,update,remove]=perms[key];
 router.get('/'+key,allow(...read),h(c.list(meta)));
 router.get('/'+key+'/:id',allow(...read),h(c.get(meta)));
 router.post('/'+key,allow(...create),h(c.create(meta)));
 router.patch('/'+key+'/:id',allow(...update),h(c.update(meta)));
 router.delete('/'+key+'/:id',allow(...remove),h(c.remove(meta)));
}
export default router;
