import { db, events } from 'hatchable';
export const access = 'public';
export default async function(req,res){
 if(req.method==='GET'){const {rows}=await db.query('SELECT * FROM categories ORDER BY name');return res.json(rows)}
 const b=req.body||{};
 if(req.method==='POST'){const name=String(b.name||'').trim();if(!name)return res.status(400).json({error:'اسم التصنيف مطلوب'});const {rows}=await db.query('INSERT INTO categories(name) VALUES($1) ON CONFLICT(name) DO UPDATE SET name=EXCLUDED.name RETURNING *',[name]);await events.publish('inventory','changed',{collection:'categories',id:rows[0].id});return res.json(rows[0])}
 return res.status(405).json({error:'Method not allowed'});
}