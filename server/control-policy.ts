/** Home Assistant's feature masks and service payloads; no arbitrary services.
 * https://developers.home-assistant.io/docs/core/entity/
 */
export class ControlError extends Error {constructor(message:string,public statusCode=400){super(message);}}
type EntityState={state:string;attributes?:Record<string,unknown>};
type Rule={keys?:string[];required?:string[];feature?:number;anyFeature?:number};
const basic={turn_on:{},turn_off:{},toggle:{}};
export const controlRules:Record<string,Record<string,Rule>>={
 light:{...basic,turn_on:{keys:['brightness','brightness_pct','color_temp_kelvin','rgb_color']}},
 switch:basic,
 cover:{open_cover:{feature:1},close_cover:{feature:2},set_cover_position:{feature:4,required:['position']},stop_cover:{feature:8},open_cover_tilt:{feature:16},close_cover_tilt:{feature:32},stop_cover_tilt:{feature:64},set_cover_tilt_position:{feature:128,required:['tilt_position']}},
 climate:{turn_on:{},turn_off:{},set_temperature:{feature:1,required:['temperature']},set_hvac_mode:{required:['hvac_mode']},set_fan_mode:{feature:8,required:['fan_mode']}},
 fan:{turn_on:{},turn_off:{},set_percentage:{feature:1,required:['percentage']},set_preset_mode:{feature:8,required:['preset_mode']}},
 media_player:{turn_on:{feature:128},turn_off:{feature:256},media_play_pause:{anyFeature:1|16384},volume_up:{feature:1024},volume_down:{feature:1024},volume_set:{feature:4,required:['volume_level']},select_source:{feature:2048,required:['source']},media_play:{feature:16384},media_pause:{feature:1}},
 scene:{turn_on:{}},button:{press:{}},
 vacuum:{start:{feature:8192},pause:{feature:4},return_to_base:{feature:16},stop:{feature:8}},
 humidifier:{turn_on:{},turn_off:{},set_humidity:{required:['humidity']}}
};
const own=(o:object,k:string)=>Object.hasOwn(o,k);
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
function number(value:unknown,min:number,max:number,name:string,integer=false){if(!finite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))throw new ControlError('Invalid '+name);}
function boundAttrs(a:Record<string,unknown>,key:string,min:number,max:number){const lo=a[key];return finite(lo)?Math.max(min,Math.min(max,lo)):min;}
function upperAttrs(a:Record<string,unknown>,key:string,min:number,max:number){const hi=a[key];return finite(hi)?Math.min(max,Math.max(min,hi)):max;}
function choice(value:unknown,list:unknown,name:string){if(typeof value!=='string'||!value.trim()||value.length>256||/[\u0000-\u001f]/.test(value))throw new ControlError('Invalid '+name);if(Array.isArray(list)&&!list.includes(value))throw new ControlError('Unsupported '+name);}
export function validateControl(entityId:string,action:string,data:Record<string,unknown>,state?:EntityState,connected=true){
 const domain=entityId.split('.')[0],rules=own(controlRules,domain)?controlRules[domain]:undefined,rule=rules&&own(rules,action)?rules[action]:undefined;
 if(!rule)throw new ControlError('Action not allowed');
 const keys=new Set([...(rule.keys??[]),...(rule.required??[])]);
 for(const key of Object.keys(data))if(!keys.has(key))throw new ControlError('Unexpected service parameter');
 for(const key of rule.required??[])if(!own(data,key))throw new ControlError('Missing '+key);
 const a=state?.attributes??{};
 if(domain==='cover'&&['garage','door','gate','damper'].includes(String(a.device_class)))throw new ControlError('This cover type is not controllable from the public panel',403);
 if(own(data,'brightness'))number(data.brightness,0,255,'brightness',true);
 for(const k of ['brightness_pct','position','tilt_position','percentage'])if(own(data,k))number(data[k],0,100,k,true);
 if(own(data,'volume_level'))number(data.volume_level,0,1,'volume level');
 if(own(data,'temperature'))number(data.temperature,boundAttrs(a,'min_temp',-100,150),upperAttrs(a,'max_temp',-100,150),'temperature');
 if(own(data,'humidity'))number(data.humidity,boundAttrs(a,'min_humidity',0,100),upperAttrs(a,'max_humidity',0,100),'humidity',true);
 if(own(data,'color_temp_kelvin'))number(data.color_temp_kelvin,boundAttrs(a,'min_color_temp_kelvin',1000,40000),upperAttrs(a,'max_color_temp_kelvin',1000,40000),'color temperature',true);
 if(own(data,'rgb_color')){if(!Array.isArray(data.rgb_color)||data.rgb_color.length!==3)throw new ControlError('Invalid RGB color');data.rgb_color.forEach(v=>number(v,0,255,'RGB channel',true));}
 if(own(data,'brightness')&&own(data,'brightness_pct'))throw new ControlError('Choose one brightness value');
 if(own(data,'rgb_color')&&own(data,'color_temp_kelvin'))throw new ControlError('Choose one color setting');
 const choices:Record<string,string>={hvac_mode:'hvac_modes',fan_mode:'fan_modes',preset_mode:'preset_modes',source:'source_list'};
 for(const [key,list] of Object.entries(choices))if(own(data,key))choice(data[key],a[list],key);
 const flags=a.supported_features;
 if(finite(flags)&&((rule.feature!==undefined&&(flags&rule.feature)!==rule.feature)||(rule.anyFeature!==undefined&&(flags&rule.anyFeature)===0)))throw new ControlError('Device does not support this action');
 if(domain==="media_player"&&action==="media_play_pause"&&finite(flags)&&state&&(flags&(state.state==="playing"?1:16384))===0)throw new ControlError("Device does not support this action");
 const colors=a.supported_color_modes;
 if(domain==='light'&&Array.isArray(colors)){
  if((own(data,'brightness')||own(data,'brightness_pct'))&&!colors.some(m=>['brightness','color_temp','hs','xy','rgb','rgbw','rgbww','white'].includes(String(m))))throw new ControlError('Brightness not supported');
  if(own(data,'color_temp_kelvin')&&!colors.includes('color_temp'))throw new ControlError('Color temperature not supported');
  if(own(data,'rgb_color')&&!colors.some(m=>['hs','xy','rgb','rgbw','rgbww'].includes(String(m))))throw new ControlError('Color not supported');
 }
 // Validate the request before availability, so invalid payloads are clearly distinguishable.
 if(!connected)throw new ControlError('Home Assistant unavailable',503);
 if(!state||state.state==='unavailable'||(state.state==='unknown'&&!['scene','button'].includes(domain)))throw new ControlError('Device unavailable',409);
 return {domain,service:action,service_data:{...data,entity_id:entityId}};
}
