import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';import {dirname} from 'node:path';
import {emptyProject,validateProject,type Project} from '../shared/project.ts';
export class Conflict extends Error{}
export class InvalidProject extends Error{constructor(public errors:string[]){super(errors.join('; '))}}
export class Store{
 readonly db:DatabaseSync;
 constructor(path:string){if(path!==':memory:')mkdirSync(dirname(path),{recursive:true});this.db=new DatabaseSync(path);this.db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS revisions(revision INTEGER PRIMARY KEY, project TEXT NOT NULL); CREATE TABLE IF NOT EXISTS metadata(key TEXT PRIMARY KEY,value INTEGER NOT NULL);');if(!this.db.prepare("SELECT value FROM metadata WHERE key='draft'").get()){this.db.prepare('INSERT INTO revisions VALUES(?,?)').run(0,JSON.stringify(emptyProject()));this.db.exec("INSERT INTO metadata VALUES('draft',0),('published',-1)");}}
 getRevision(key:'draft'|'published'){return Number((this.db.prepare('SELECT value FROM metadata WHERE key=?').get(key) as {value:number}).value)}
 getProject(revision:number):Project|null{const row=this.db.prepare('SELECT project FROM revisions WHERE revision=?').get(revision) as {project:string}|undefined;return row?JSON.parse(row.project):null;}
 snapshot(published=false){const revision=this.getRevision(published?'published':'draft');return {revision,publishedRevision:this.getRevision('published'),project:this.getProject(revision)}}
 save(input:unknown,expectedRevision:number){const check=validateProject(input);if(!check.valid||!check.project)throw new InvalidProject(check.errors);this.db.exec('BEGIN IMMEDIATE');try{const current=this.getRevision('draft');if(current!==expectedRevision)throw new Conflict('Draft revision changed');const revision=current+1;check.project.updatedAt=new Date().toISOString();this.db.prepare('INSERT INTO revisions VALUES(?,?)').run(revision,JSON.stringify(check.project));this.db.prepare("UPDATE metadata SET value=? WHERE key='draft'").run(revision);this.db.exec('COMMIT');return this.snapshot();}catch(e){this.db.exec('ROLLBACK');throw e;}}
 publish(expectedRevision:number){this.db.exec('BEGIN IMMEDIATE');try{const revision=this.getRevision('draft');if(revision!==expectedRevision)throw new Conflict('Draft revision changed');const p=this.getProject(revision);if(!p?.floors.some(f=>f.rooms.length||f.walls.length))throw new InvalidProject(['Draw a floor before publishing']);this.db.prepare("UPDATE metadata SET value=? WHERE key='published'").run(revision);this.db.exec('COMMIT');return this.snapshot(true);}catch(e){this.db.exec('ROLLBACK');throw e;}}
}
