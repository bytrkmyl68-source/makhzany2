import { db } from 'hatchable';
export const access='public';
export default async function(req,res){
 const [p,m,low,total]=await Promise.all([
  db.query('SELECT count(*)::int AS count FROM products WHERE is_deleted=false'),
  db.query('SELECT COALESCE(sum(quantity),0)::numeric AS total FROM products WHERE is_deleted=false'),
  db.query('SELECT count(*)::int AS count FROM products WHERE is_deleted=false AND quantity<=min_quantity'),
  db.query('SELECT * FROM stock_movements ORDER BY created_at DESC LIMIT 8')
 ]);
 res.json({products:p.rows[0].count,units:Number(m.rows[0].total),lowStock:low.rows[0].count,recent:total.rows});
}