import { db, storage } from 'hatchable';
export async function createBackup(){
 const [categories,products,movements,audit]=await Promise.all([
  db.query('SELECT * FROM categories ORDER BY created_at'),
  db.query('SELECT * FROM products ORDER BY created_at'),
  db.query('SELECT * FROM stock_movements ORDER BY created_at'),
  db.query('SELECT * FROM audit_logs ORDER BY created_at')
 ]);
 const payload={format:'makhzany-backup-v1',created_at:new Date().toISOString(),categories:categories.rows,products:products.rows,movements:movements.rows,audit:audit.rows};
 const key='backups/makhzany-'+Date.now()+'.json';
 await storage.put(key,new TextEncoder().encode(JSON.stringify(payload)),'application/json');
 const saved=await db.query('INSERT INTO backup_runs(storage_key,status,product_count,movement_count) VALUES($1,$2,$3,$4) RETURNING *',[key,'completed',products.rows.length,movements.rows.length]);
 const stale=await db.query('SELECT id,storage_key FROM backup_runs ORDER BY created_at DESC OFFSET 30');
 for(const old of stale.rows){await storage.del(old.storage_key);await db.query('DELETE FROM backup_runs WHERE id=$1',[old.id]);}
 return saved.rows[0];
}