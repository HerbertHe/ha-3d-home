export type { Project, Floor, Room, Wall, Opening, Furniture, Device } from '../../shared/project.ts';
export interface HAState {entity_id?:string;state:string;attributes?:Record<string,unknown>;last_changed?:string}
export interface CatalogEntity {entity_id:string;name?:string;friendly_name?:string;area_id?:string|null;domain?:string;state?:string;disabled_by?:string|null;hidden_by?:string|null;entity_category?:string|null;device_class?:string|null;attributes?:Record<string,unknown>}
export interface Area {area_id:string;name:string}
export interface ProjectResult {project:import('../../shared/project.ts').Project;revision:number;publishedRevision:number|null}
export interface StateResult {states:Record<string, HAState>|HAState[];connected:boolean}
export interface CatalogResult {areas:Area[];entities:CatalogEntity[];connected:boolean}
export type Point=[number,number];
export type Selection={type:'room'|'wall'|'opening'|'furniture'|'device';id:string};
export const uuid=()=>{if(typeof crypto.randomUUID==='function')return crypto.randomUUID();const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;const h=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20)};
export function stateMap(raw:StateResult['states']):Record<string,HAState>{return Array.isArray(raw)?Object.fromEntries(raw.filter(x=>x.entity_id).map(x=>[x.entity_id!,x])):raw??{}}
export async function api<T>(path:string,method='GET',body?:unknown):Promise<T>{const r=await fetch('/api'+path,{method,credentials:'same-origin',headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});let b:unknown;try{b=await r.json()}catch{throw Error('服务器响应异常 ('+r.status+')')}if(!r.ok){const msg=(b as {message?:string;error?:string}).message??(b as {error?:string}).error??'请求失败';throw Error(msg+' ('+r.status+')')}return b as T}
