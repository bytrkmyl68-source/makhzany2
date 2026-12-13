import { db, events } from 'hatchable';
export const access = 'public';
export default async function(req,res){
  if(req.method==='GET'){
    const q=String(req.query?.q||'').trim();
    const {rows}=await db.query("SELECT p.*, c.name AS category_name FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.is_deleted=false AND ($1='' OR p.name ILIKE '%' || $1 || '%' OR COALESCE(p.sku,'') ILIKE '%' || $1 || '%') ORDER BY p.updated_at DESC",[q]);
    return res.json(rows);
  }
  const b=req.body||{};
  if(req.method==='POST'){
    if(!String(b.name||'').trim()) return res.status(400).json({error:'اسم المنتج مطلوب'});
    const qty=Number(b.quantity||0), min=Number(b.min_quantity||0);
    if(!Number.isFinite(qty)||qty<0||!Number.isFinite(min)||min<0) return res.status(400).json({error:'الكمية أو الحد الأدنى غير صحيح'});
    const {rows}=await db.query('INSERT INTO products(name,sku,category_id,quantity,unit,location,min_quantity,image_url,notes) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',[String(b.name).trim(),b.sku||null,b.category_id||null,qty,String(b.unit||'قطعة'),String(b.location||''),min,b.image_url||null,String(b.notes||'')]);
    if(qty>0){await db.query("INSERT INTO stock_movements(product_id,product_name_snapshot,movement_type,quantity,quantity_before,quantity_after,person_name,note,idempotency_key) VALUES($1,$2,'in',$3,0,$3,$4,$5,$6)",[rows[0].id,rows[0].name,qty,String(b.opening_person||'الرصيد الافتتاحي'), 'رصيد افتتاحي عند إنشاء المنتج','opening-'+rows[0].id]);}
    await db.query("INSERT INTO audit_logs(entity_type,entity_id,entity_name_snapshot,action,new_data) VALUES('product',$1,$2,'created',$3::jsonb)",[rows[0].id,rows[0].name,JSON.stringify(rows[0])]);
    await events.publish('inventory','changed',{collection:'products',id:rows[0].id});
    return res.json(rows[0]);
  }
  if(req.method==='PUT'){
    if(!b.id||!String(b.name||'').trim()) return res.status(400).json({error:'بيانات المنتج غير مكتملة'});
    const before=await db.query('SELECT * FROM products WHERE id=$1 AND is_deleted=false',[b.id]);
    if(!before.rows.length) return res.status(404).json({error:'المنتج غير موجود'});
    const {rows}=await db.query("UPDATE products SET name=$2,sku=$3,category_id=$4,unit=$5,location=$6,min_quantity=$7,image_url=$8,notes=$9,updated_at=now() WHERE id=$1 AND is_deleted=false RETURNING *",[b.id,String(b.name).trim(),b.sku||null,b.category_id||null,String(b.unit||'قطعة'),String(b.location||''),Math.max(0,Number(b.min_quantity||0)),b.image_url||null,String(b.notes||'')]);
    await db.query("INSERT INTO audit_logs(entity_type,entity_id,entity_name_snapshot,action,old_data,new_data) VALUES('product',$1,$2,'updated',$3::jsonb,$4::jsonb)",[b.id,rows[0].name,JSON.stringify(before.rows[0]),JSON.stringify(rows[0])]);
    await events.publish('inventory','changed',{collection:'products',id:b.id});
    return res.json(rows[0]);
  }
  if(req.method==='DELETE'){
    if(!b.id) return res.status(400).json({error:'معرف المنتج مطلوب'});
    const before=await db.query('SELECT * FROM products WHERE id=$1 AND is_deleted=false',[b.id]);
    if(!before.rows.length) return res.status(404).json({error:'المنتج غير موجود'});
    const {rows}=await db.query('UPDATE products SET is_deleted=true,updated_at=now() WHERE id=$1 AND is_deleted=false RETURNING *',[b.id]);
    await db.query("INSERT INTO audit_logs(entity_type,entity_id,entity_name_snapshot,action,old_data,new_data) VALUES('product',$1,$2,'deleted',$3::jsonb,$4::jsonb)",[b.id,before.rows[0].name,JSON.stringify(before.rows[0]),JSON.stringify(rows[0])]);
    await events.publish('inventory','changed',{collection:'products',id:b.id});
    return res.json({ok:true});
  }
  res.setHeader('Allow','GET, POST, PUT, DELETE'); return res.status(405).json({error:'Method not allowed'});
}