import { db, storage } from 'hatchable';
export const access='admin';
export default async function(req,res){
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 const id=String(req.body?.id||'');if(!id)return res.status(400).json({error:'معرف النسخة مطلوب'});if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return res.status(400).json({error:'معرف النسخة غير صالح'});
 const found=await db.query("SELECT * FROM backup_runs WHERE id=$1 AND status='completed'",[id]);if(!found.rows.length)return res.status(404).json({error:'النسخة غير موجودة'});
 const file=await storage.get(found.rows[0].storage_key);if(!file)return res.status(404).json({error:'ملف النسخة غير موجود'});
 const data=JSON.parse(new TextDecoder().decode(file.buffer));if(data.format!=='makhzany-backup-v1')return res.status(400).json({error:'صيغة النسخة غير مدعومة'});
 const statements=[{sql:'DELETE FROM stock_movements',params:[]},{sql:'DELETE FROM audit_logs',params:[]},{sql:'DELETE FROM products',params:[]},{sql:'DELETE FROM categories',params:[]}];
 for(const c of data.categories||[])statements.push({sql:'INSERT INTO categories(id,name,created_at) VALUES($1,$2,$3)',params:[c.id,c.name,c.created_at]});
 for(const p of data.products||[])statements.push({sql:'INSERT INTO products(id,name,sku,category_id,quantity,unit,location,min_quantity,image_url,notes,is_deleted,created_at,updated_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)',params:[p.id,p.name,p.sku,p.category_id,p.quantity,p.unit,p.location,p.min_quantity,p.image_url,p.notes,p.is_deleted,p.created_at,p.updated_at]});
 for(const m of data.movements||[])statements.push({sql:'INSERT INTO stock_movements(id,product_id,product_name_snapshot,movement_type,quantity,quantity_before,quantity_after,person_name,note,idempotency_key,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',params:[m.id,m.product_id,m.product_name_snapshot,m.movement_type,m.quantity,m.quantity_before,m.quantity_after,m.person_name,m.note,m.idempotency_key,m.created_at]});
 for(const a of data.audit||[])statements.push({sql:'INSERT INTO audit_logs(id,entity_type,entity_id,entity_name_snapshot,action,old_data,new_data,person_name,created_at) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9)',params:[a.id,a.entity_type,a.entity_id,a.entity_name_snapshot,a.action,a.old_data?JSON.stringify(a.old_data):null,a.new_data?JSON.stringify(a.new_data):null,a.person_name,a.created_at]});
 await db.transaction(statements);return res.json({ok:true,restored:{categories:(data.categories||[]).length,products:(data.products||[]).length,movements:(data.movements||[]).length,audit:(data.audit||[]).length}});
}
