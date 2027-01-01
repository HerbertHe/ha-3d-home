import type {CatalogEntity,HAState,Project,Room} from './types';
export type DashboardEntry={entityId:string;name?:string};
export type DashboardKind='weather'|'scene'|'environment'|'shortcut';
export const ENV_CLASSES=new Set(['temperature','humidity','aqi','carbon_dioxide','pm25','pm10','volatile_organic_compounds','pressure','illuminance']);
export const CONTROL_DOMAINS=new Set(['light','switch','cover','climate','fan','humidifier','media_player','button','vacuum']);
export function entityDomain(id:string){return id.split('.')[0]}
export function sensorClass(entity:CatalogEntity|HAState|undefined){return String(entity?.attributes?.device_class??(entity as CatalogEntity|undefined)?.device_class??'')}
export function dashboardKind(e:CatalogEntity):DashboardKind|undefined{
 if(e.disabled_by||e.hidden_by||e.entity_category||!e.entity_id)return undefined;
 const domain=entityDomain(e.entity_id);
 if(domain==='weather'||domain==='scene')return domain;
 if(domain==='cover'&&['garage','door','gate','damper'].includes(String(e.attributes?.device_class??e.device_class)))return undefined;
 if(domain==='sensor'&&ENV_CLASSES.has(sensorClass(e)))return 'environment';
 if(CONTROL_DOMAINS.has(domain))return 'shortcut';
}
export function labelOf(e:CatalogEntity){return e.name||e.friendly_name||e.entity_id}
export function rowEntry(e:CatalogEntity):DashboardEntry{return {entityId:e.entity_id,name:labelOf(e)}}
export function availableState(s:HAState|undefined){return !!s&&!['unavailable','unknown',''].includes(s.state)}
export function roomCandidates(room:Room,entities:CatalogEntity[],alreadyPhysical:string[]=[]){
 if(!room.haAreaId)return [];
 const physical=new Set(alreadyPhysical);
 return entities.filter(e=>e.area_id===room.haAreaId&&!physical.has(e.entity_id)&&(dashboardKind(e)==='environment'||(dashboardKind(e)==='shortcut'&&['light','cover','climate','fan','media_player'].includes(entityDomain(e.entity_id))))).sort((a,b)=>labelOf(a).localeCompare(labelOf(b),'zh-CN'));
}
export function allEntries(p:Project):DashboardEntry[]{
 const entries=[...p.dashboardWidgets,...p.floors.flatMap(f=>[...f.devices,...f.rooms.flatMap(r=>r.bindings?.controls??[])])];
 const unique=new Map<string,DashboardEntry>();for(const e of entries)if(!unique.has(e.entityId))unique.set(e.entityId,{entityId:e.entityId,name:e.name});return [...unique.values()];
}
export function climateMetrics(entries:DashboardEntry[],states:Record<string,HAState>){
 return entries.flatMap(e=>{const s=states[e.entityId],klass=sensorClass(s);if(!availableState(s))return [];
 if(entityDomain(e.entityId)==='sensor'&&ENV_CLASSES.has(klass)&&s.state.trim()!==''&&Number.isFinite(Number(s.state)))return [{...e,name:e.name||String(s.attributes?.friendly_name??e.entityId),value:Number(s.state),unit:typeof s.attributes?.unit_of_measurement==='string'?s.attributes.unit_of_measurement:'',kind:klass}];return []});
}
export function weatherIcon(condition?:string){return condition==='sunny'?'sun':condition==='clear-night'?'moon':condition?.includes('rain')?'rain':condition?.includes('snow')?'snow':condition==='windy'||condition==='windy-variant'?'gauge':'cloud'}
export const weatherLabels:Record<string,string>={sunny:'晴', 'clear-night':'晴朗',cloudy:'阴',partlycloudy:'多云',rainy:'雨',pouring:'大雨',lightning:'雷电','lightning-rainy':'雷阵雨',snowy:'雪','snowy-rainy':'雨夹雪',fog:'雾',hail:'冰雹',windy:'有风','windy-variant':'大风',exceptional:'极端天气'};
export function finiteNumber(x:unknown){return typeof x==='number'&&Number.isFinite(x)?x:undefined}
