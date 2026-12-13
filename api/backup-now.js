import { createBackup } from 'lib/backup.js';
export const access='public';
export default async function(req,res){if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});const backup=await createBackup();res.json({ok:true,backup});}