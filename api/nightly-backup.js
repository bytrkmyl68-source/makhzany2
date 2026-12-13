import { createBackup } from 'lib/backup.js';
export const access='scheduler';
export const schedule='0 2 * * *';
export default async function(req,res){const backup=await createBackup();res.json({ok:true,backup_id:backup.id,created_at:backup.created_at});}