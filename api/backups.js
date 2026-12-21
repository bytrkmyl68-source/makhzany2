import { db } from 'hatchable';
export const access='public';
export default async function(req,res){
 if(req.method!=='GET')return res.status(405).json({error:'استعادة النسخ الاحتياطية متاحة من إدارة المشروع فقط'});
 const {rows}=await db.query('SELECT id,status,product_count,movement_count,created_at FROM backup_runs ORDER BY created_at DESC LIMIT 100');
 return res.json(rows);
}
