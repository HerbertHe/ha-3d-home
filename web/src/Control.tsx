
import React,{useRef,useState,useEffect} from 'react';
import type {HAState} from './types';
import {api} from './types';
import {lightColor} from './deviceModels';
import {Icon} from './icons';
import {capability,controlAvailable,displayState,finite,isRunning,listOfStrings,sliderPayload,sliderSpec,stateLabels,deviceIcons} from './controlModel';

export function Control({device,states,connected,readOnly=false}:{device:{entityId:string;name?:string};states:Record<string,HAState>;connected:boolean;readOnly?:boolean}){
 const id=device.entityId, domain=id.split('.')[0],s=states[id],a=s?.attributes??{},state=s?.state??'unknown',name=device.name??String(a.friendly_name??id);
 const [pickedColor,setPickedColor]=useState<string|null>(null);
 const [pending,setPending]=useState(false),[error,setError]=useState(''),[sliding,setSliding]=useState<{key:string;value:number}|null>(null),busy=useRef(false),draft=useRef<{key:string;value:number}|null>(null);
 useEffect(()=>{setSliding(null);draft.current=null;setError('');setPickedColor(null)},[id]);
 const disabled=!controlAvailable(domain,s,connected,readOnly)||pending;
 const active=isRunning(domain,state);
 const action=async(service:string,data:Record<string,unknown>={})=>{if(disabled||busy.current)return;busy.current=true;setPending(true);setError('');try{await api('/control','POST',{entityId:id,action:service,data})}catch(e){setError(e instanceof Error?e.message:String(e))}finally{busy.current=false;setPending(false)}};
 const cap=(flag:number)=>capability(a,flag);
 const slider=(label:string,value:unknown,min:unknown,max:unknown,service:string,key:string,step:unknown=1,unit='')=>{
  const spec=sliderSpec(value,min,max,step);if(!spec)return null;
  const current=sliding?.key===key?sliding.value:spec.value;
  const commit=()=>{const item=draft.current;if(item?.key!==key)return;draft.current=null;setSliding(null);const body=sliderPayload(key,item.value,spec.min,spec.max);if(body&&item.value!==spec.value)void action(service,body)};
  const cancel=()=>{draft.current=null;setSliding(null)};
  return <label className="control-slider"><span><span>{label}</span><b>{Number(current.toFixed(2))}{unit}</b></span><input aria-label={name+' '+label} type="range" min={spec.min} max={spec.max} step={spec.step} value={current} disabled={disabled} onChange={e=>{const next={key,value:Number(e.target.value)};draft.current=next;setSliding(next)}} onPointerUp={commit} onPointerCancel={cancel} onKeyUp={e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown','Enter'].includes(e.key))commit()}} onBlur={commit}/></label>
 };
 const select=(label:string,values:string[],current:unknown,service:string,key:string,translate=false)=>{
  if(!values.length)return null;const selected=typeof current==='string'&&values.includes(current)?current:'';
  return <label className="field"><span>{label}</span><select aria-label={name+' '+label} disabled={disabled} value={selected} onChange={e=>{if(values.includes(e.target.value))void action(service,{[key]:e.target.value})}}>{!selected&&<option value="" disabled>请选择</option>}{values.map(x=><option key={x} value={x}>{translate?stateLabels[x]??x:x}</option>)}</select></label>
 };
 const buttons=(actions:{service:string;label:string;available:boolean}[])=>{const available=actions.filter(x=>x.available);return available.length?<div className="control-actions">{available.map(x=><button key={x.service} aria-label={name+' '+x.label} disabled={disabled} onClick={()=>action(x.service)}>{x.label}</button>)}</div>:null};
 const colorModes=listOfStrings(a.supported_color_modes),dim=colorModes.some(x=>!['onoff','unknown'].includes(x));
 const colorSupported=colorModes.some(x=>['hs','xy','rgb','rgbw','rgbww'].includes(x));
 const currentColor=lightColor(s);
 const power=['light','switch','fan','humidifier'].includes(domain);
 return <article className={'control-card '+(active?'active-state':'')} aria-label={name} aria-busy={pending}>
  <div className="control-head"><span className="control-icon"><Icon name={deviceIcons[domain]??'device'}/></span><div><strong title={name}>{name}</strong><small>{connected?displayState(domain,s):'连接断开'}{pending?' · 发送中':''}</small></div>
  {!readOnly&&power&&<button className={'power-toggle '+(active?'on':'')} aria-label={name+(active?' 关闭':' 开启')} aria-pressed={active} title={active?'关闭':'开启'} disabled={disabled} onClick={()=>action(active?'turn_off':'turn_on')}><Icon name="power"/></button>}</div>
  {!readOnly&&domain==='light'&&<>{dim&&finite(a.brightness)&&slider('亮度',Math.round(a.brightness*100/255),0,100,'turn_on','brightness',1,'%')}{colorModes.includes('color_temp')&&slider('色温',a.color_temp_kelvin,a.min_color_temp_kelvin,a.max_color_temp_kelvin,'turn_on','color_temp_kelvin',1,' K')}{colorSupported&&<div className="control-color"><label><span>灯光颜色</span><input type="color" aria-label={name+' 灯光颜色'} value={pickedColor??currentColor} disabled={disabled} onChange={e=>setPickedColor(e.target.value)}/></label><button disabled={disabled||!pickedColor} onClick={()=>{if(pickedColor&&/^#[a-f0-9]{6}$/i.test(pickedColor)){const rgb=pickedColor.match(/[a-f0-9]{2}/gi)!.map(x=>parseInt(x,16));void action('turn_on',{rgb_color:rgb});setPickedColor(null)}}}>应用颜色</button></div>}</>}
  {!readOnly&&domain==='cover'&&<>{buttons([{service:'open_cover',label:'开启',available:cap(1)},{service:'stop_cover',label:'停止',available:cap(8)},{service:'close_cover',label:'关闭',available:cap(2)}])}{cap(4)&&slider('开合位置',a.current_position,0,100,'set_cover_position','position',1,'%')}{(cap(16)||cap(32)||cap(64))&&<div className="control-section-label">叶片控制</div>}{buttons([{service:'open_cover_tilt',label:'打开叶片',available:cap(16)},{service:'stop_cover_tilt',label:'停止叶片',available:cap(64)},{service:'close_cover_tilt',label:'关闭叶片',available:cap(32)}])}{cap(128)&&slider('叶片角度',a.current_tilt_position,0,100,'set_cover_tilt_position','tilt_position',1,'%')}</>}
  {!readOnly&&domain==='climate'&&<>{select('模式',listOfStrings(a.hvac_modes),state,'set_hvac_mode','hvac_mode',true)}{cap(1)&&slider('目标温度',a.temperature,a.min_temp,a.max_temp, 'set_temperature','temperature',a.target_temp_step??1,'°')}{cap(8)&&select('风速',listOfStrings(a.fan_modes),a.fan_mode,'set_fan_mode','fan_mode',true)}</>}
  {!readOnly&&domain==='media_player'&&<>{buttons([{service:'turn_on',label:'开启',available:cap(128)},{service:state==='playing'?'media_pause':'media_play',label:state==='playing'?'暂停':'播放',available:state==='playing'?cap(1):cap(16384)},{service:'turn_off',label:'关闭',available:cap(256)}])}{cap(4)&&finite(a.volume_level)&&slider('音量',Math.round(a.volume_level*100),0,100,'volume_set','volume_level',1,'%')}{cap(1024)&&buttons([{service:'volume_down',label:'音量 −',available:true},{service:'volume_up',label:'音量 +',available:true}])}{cap(2048)&&select('输入源',listOfStrings(a.source_list),a.source,'select_source','source')}</>}
  {!readOnly&&domain==='fan'&&<>{cap(1)&&slider('风速',a.percentage,0,100,'set_percentage','percentage',a.percentage_step??1,'%')}{cap(8)&&select('预设风速',listOfStrings(a.preset_modes),a.preset_mode,'set_preset_mode','preset_mode',true)}</>}
  {!readOnly&&domain==='humidifier'&&slider('目标湿度',a.humidity,a.min_humidity,a.max_humidity,'set_humidity','humidity',1,'%')}
  {!readOnly&&domain==='vacuum'&&buttons([{service:'start',label:'开始',available:cap(8192)},{service:'pause',label:'暂停',available:cap(4)},{service:'stop',label:'停止',available:cap(8)},{service:'return_to_base',label:'回充',available:cap(16)}])}
  {!readOnly&&domain==='button'&&<button disabled={disabled} className="control-wide" aria-label={name+' 发送指令'} onClick={()=>action('press')}>发送指令</button>}
  {!readOnly&&domain==='scene'&&<button disabled={disabled} className="control-wide" aria-label={name+' 激活场景'} onClick={()=>{if(window.confirm('激活场景「'+name+'」？'))void action('turn_on')}}>激活场景</button>}
  {error&&<p className="error" role="alert">{error}</p>}
 </article>;
}
