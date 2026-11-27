import { DatabaseSync } from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
export function localD1(path=':memory:') {
 const sqlite=new DatabaseSync(path);
 // Local preview only: deployment migrations are applied by Sites, not by request handlers.
 sqlite.exec('CREATE TABLE IF NOT EXISTS local_migration_history (name TEXT PRIMARY KEY)');
 const directory=fileURLToPath(new URL('../drizzle/',import.meta.url));
 for(const file of readdirSync(directory).filter(f=>f.endsWith('.sql')).sort()) {
  if(!sqlite.prepare('SELECT name FROM local_migration_history WHERE name=?').get(file)) {
   sqlite.exec(readFileSync(directory+'/'+file,'utf8'));
   sqlite.prepare('INSERT INTO local_migration_history (name) VALUES (?)').run(file);
  }
 }
 const database={
  sqlite,
  async batch(statements){
   sqlite.exec('BEGIN');
   try {const results=statements.map(s=>s.runSync());sqlite.exec('COMMIT');return results;}
   catch(error){sqlite.exec('ROLLBACK');throw error;}
  },
  prepare(sql) {
   let args=[];
   return {
    bind(...values){args=values;return this;},
    async first(){return sqlite.prepare(sql).get(...args)||null;},
    async all(){return {results:sqlite.prepare(sql).all(...args)};},
    runSync(){const result=sqlite.prepare(sql).run(...args);return {meta:{changes:Number(result.changes)}};},
    async run(){return this.runSync();},
   };
  },
 };
 return database;
}
