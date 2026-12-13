import { db, events } from 'hatchable';
export const access = 'public';
export default async function(req,res){
 if(req.method==='GET'){
  const q=String(req.query?.q||'').trim(), type=String(req.query?.type||'').trim();
  const {rows}=await db.query("SELECT * FROM stock_movements WHERE ($1='' OR product_name_snapshot ILIKE '%' || $1 || '%' OR person_name ILIKE '%' || $1 || '%') AND ($2='' OR movement_type=$2) ORDER BY created_at DESC",[q,type]);return res.json(rows);
 }
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 const b=req.body||{}, id=String(b.product_id||''), type=String(b.movement_type||''), person=String(b.person_name||'').trim(), key=String(b.idempotency_key||'');
 const amount=Number(b.quantity);
 if(!id||!['in','out','adjustment'].includes(type)||!person||!key||!Number.isFinite(amount)||amount<=0)return res.status(400).json({error:'أكمل بيانات العملية والكمية واسم المسؤول'});
 const prior=await db.query('SELECT * FROM stock_movements WHERE idempotency_key=$1',[key]);
 if(prior.rows.length)return res.json({...prior.rows[0],duplicate:true});
 const sql="WITH current_row AS MATERIALIZED (SELECT id,name,quantity FROM products WHERE id=$1 AND is_deleted=false FOR UPDATE), changed AS (UPDATE products p SET quantity=CASE WHEN $2='in' THEN p.quantity+$3 WHEN $2='out' THEN p.quantity-$3 ELSE $3 END,updated_at=now() FROM current_row c WHERE p.id=c.id AND (($2<>'out' OR c.quantity >= $3) AND ($2<>'adjustment' OR c.quantity <> $3)) RETURNING p.id,p.name,c.quantity AS before_qty,p.quantity AS after_qty), inserted AS (INSERT INTO stock_movements(product_id,product_name_snapshot,movement_type,quantity,quantity_before,quantity_after,person_name,note,idempotency_key) SELECT id,name,$2,abs(after_qty-before_qty),before_qty,after_qty,$4,$5,$6 FROM changed RETURNING *) SELECT * FROM inserted";
 const result=await db.query(sql,[id,type,amount,person,String(b.note||''),key]);
 if(!result.rows.length)return res.status(409).json({error:'تعذر تنفيذ العملية: المنتج غير موجود أو الكمية غير كافية أو لم يتغير الرصيد'});
 await events.publish('inventory','changed',{collection:'products',id});
 await events.publish('inventory','changed',{collection:'movements',id:result.rows[0].id});
 return res.json(result.rows[0]);
}