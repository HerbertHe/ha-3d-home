
import type { HAState } from './types';
export const stateLabels:Record<string,string>={on:'开启',off:'关闭',open:'打开',closed:'关闭',opening:'开启中',closing:'关闭中',idle:'空闲',playing:'播放中',paused:'暂停',standby:'待机',buffering:'缓冲中',unavailable:'不可用',unknown:'未知',heat:'制热',cool:'制冷',auto:'自动',heat_cool:'自动冷热',dry:'除湿',fan_only:'送风',cleaning:'清扫中',returning:'回充中',docked:'已回充',error:'故障',locked:'已锁',unlocked:'已解锁',armed_home:'在家布防',armed_away:'离家布防',disarmed:'撤防',triggered:'告警',home:'在家',not_home:'离家'};
export const deviceIcons:Record<string,string>={light:'light',cover:'curtain',climate:'thermo',media_player:'monitor',switch:'power',fan:'fan',humidifier:'droplet',button:'button',scene:'play',vacuum:'vacuum',sensor:'gauge',binary_sensor:'shield',camera:'camera',lock:'lock',alarm_control_panel:'shield',weather:'cloud',person:'person'};
export const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
export const listOfStrings=(v:unknown):string[]=>Array.isArray(v)?v.filter((s):s is string=>typeof s==='string'&&s.length>0):[];
export function capability(a:Record<string,unknown>,flag:number){return finite(a.supported_features)&&(Math.trunc(a.supported_features)&flag)!==0;}
export function controlAvailable(domain:string,state:HAState|undefined,connected:boolean,readOnly=false){return connected&&!readOnly&&!!state&&!(domain==='cover'&&['garage','door','gate','damper'].includes(String(state.attributes?.device_class??'')))&&state.state!=='unavailable'&&(state.state!=='unknown'||domain==='button'||domain==='scene');}
export function displayState(domain:string,state?:HAState){
 if(!state)return '无状态';
 const value=state.state,a=state.attributes??{};
 if((domain==='scene'||domain==='button')&&/^\d{4}-\d{2}-\d{2}T/.test(value)){
  const when=new Date(value);if(Number.isFinite(when.getTime()))return '上次 '+new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(when);
 }
 if(domain==='sensor'&&!['unknown','unavailable'].includes(value)){
  const unit=typeof a.unit_of_measurement==='string'?a.unit_of_measurement:'';
  return value+(unit?' '+unit:'');
 }
 if(domain==='binary_sensor'&&['on','off'].includes(value)){
  const names:Record<string,[string,string]>={door:['打开','关闭'],window:['打开','关闭'],opening:['打开','关闭'],motion:['检测到活动','无活动'],occupancy:['有人','无人'],presence:['在场','不在场'],moisture:['检测到水','干燥'],smoke:['检测到烟雾','正常'],battery:['低电量','正常'],connectivity:['连接','断开']};
  const pair=names[String(a.device_class??'')];if(pair)return pair[value==='on'?0:1];
 }
 return stateLabels[value]??value;
}
export function isRunning(domain:string,state:string){
 if(['light','switch','fan','humidifier'].includes(domain))return state==='on';
 if(domain==='cover')return ['open','opening','closing'].includes(state);
 if(domain==='climate')return ['heat','cool','auto','heat_cool','dry','fan_only'].includes(state);
 if(domain==='media_player')return ['on','playing','paused','idle','buffering'].includes(state);
 if(domain==='vacuum')return ['cleaning','returning','paused'].includes(state);
 return state==='on';
}
export function sliderSpec(value:unknown,min:unknown,max:unknown,step:unknown=1){
 if(!finite(value)||!finite(min)||!finite(max)||!finite(step)||step<=0||max<=min||value<min||value>max)return null;
 return {value,min,max,step};
}
export function sliderPayload(key:string,value:number,min:number,max:number){
 if(![value,min,max].every(Number.isFinite)||value<min||value>max)return null;
 return {[key]:key==='volume_level'?value/100:key==='brightness'?Math.round(value*255/100):['position','tilt_position','percentage','humidity','brightness_pct','color_temp_kelvin'].includes(key)?Math.round(value):value};
}
