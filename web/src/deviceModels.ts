import * as THREE from 'three';
import type {Device,HAState} from './types';

export type DeviceStyle='tv'|'curtain'|'blind'|'light'|'climate'|'fan'|'switch'|'sensor'|'speaker'|'camera'|'vacuum'|'purifier'|'lock'|'button'|'hub';
export const deviceStyleLabels:Record<DeviceStyle,string>={tv:'电视',curtain:'开合窗帘',blind:'百叶或卷帘',light:'灯具',climate:'空调',fan:'风扇',switch:'墙壁开关',sensor:'传感器',speaker:'音响',camera:'摄像头',vacuum:'扫地机器人',purifier:'空气净化器 / 加湿器',lock:'门锁',button:'按键',hub:'网关 / 通用设备'};
export function deviceStyle(d:Pick<Device,'entityId'|'kind'|'modelId'|'name'>,state?:HAState):DeviceStyle{
 const override=d.modelId.startsWith('visual.')?d.modelId.slice(7):'';if(Object.prototype.hasOwnProperty.call(deviceStyleLabels,override))return override as DeviceStyle;
 const domain=d.entityId.split('.')[0],klass=String(state?.attributes?.device_class??''),hint=[d.modelId,d.kind,d.entityId,d.name,state?.attributes?.friendly_name].join(' ').toLowerCase();
 if(domain==='cover')return ['blind','shade','shutter'].includes(klass)||/blind|百叶|roller|卷帘|shade/.test(hint)?'blind':'curtain';
 if(domain==='media_player')return klass==='tv'||/(^|[._\s])tv([._\s]|$)|television|monitor|mitv|smarttv|androidtv|webos|电视|投影/.test(hint)?'tv':'speaker';
 const native:Record<string,DeviceStyle>={light:'light',climate:'climate',fan:'fan',vacuum:'vacuum',humidifier:'purifier',camera:'camera',lock:'lock',button:'button',switch:'switch',sensor:'sensor',binary_sensor:'sensor',weather:'sensor',alarm_control_panel:'sensor',person:'sensor',device_tracker:'sensor'};
 if(native[domain])return native[domain];
 if(/curtain|blind|shade|窗帘|百叶/.test(hint))return /blind|百叶|roller|卷帘/.test(hint)?'blind':'curtain';
 if(/(^|[._\s])tv([._\s]|$)|television|monitor|电视|投影/.test(hint))return 'tv';
 if(/speaker|音响/.test(hint))return 'speaker';
 if(/light|lamp|灯/.test(hint))return 'light';
 if(/climate|air_condition|空调/.test(hint))return 'climate';
 if(/fan|风扇/.test(hint))return 'fan';
 if(/vacuum|扫地/.test(hint))return 'vacuum';
 if(/purifier|humidifier|净化|加湿/.test(hint))return 'purifier';
 if(/camera|摄像/.test(hint))return 'camera';
 if(/lock|门锁/.test(hint))return 'lock';
 if(/button|按键/.test(hint))return 'button';
 if(/switch|outlet|plug|开关|插座/.test(hint))return 'switch';
 if(/sensor|传感/.test(hint))return 'sensor';
 return 'hub';
}
export function devicePlacementHeight(style:DeviceStyle,floorHeight:number){const level=style==='light'?floorHeight-.12:style==='curtain'||style==='blind'?floorHeight-.15:style==='climate'||style==='camera'?floorHeight-.35:style==='vacuum'?.07:style==='purifier'?.24:style==='tv'?1.20:style==='speaker'?.25:style==='fan'?.65:1.1;return Math.max(.06,Math.min(floorHeight-.04,level))}
export function deviceStatus(s?:HAState){
 const known=!!s&&s.state!=='unavailable'&&s.state!=='unknown';
 const active=known&&['on','open','playing','heat','cool','auto','dry','fan_only','opening','closing','cleaning','returning','active','humidifying','locked'].includes(s!.state);
 return {known,active,color:!known?'#94a3b8':active?'#32c4a6':'#7895af'};
}
/** A model's neutral origin is the placement point. Device.scale and device.rotation are
 * applied by Scene; imported dimensions are not guessed or overwritten. */
export function createDeviceModel(d:Device, dark:boolean,initialState?:HAState){
 const style=deviceStyle(d,initialState),group=new THREE.Group(),shell=material(dark?'#d4e0eb':'#f1f4f6'),edge=material('#8d9aa8'),charcoal=material('#243846'),screen=material('#172d3b',.27),cloth=material(dark?'#a4bbda':'#c7d8e2',.94),accent=material('#94a3b8',.45),lamp=material('#e9edf1',.35);
 const pieces:THREE.Object3D[]=[];const add=(...p:THREE.Object3D[])=>{pieces.push(...p);group.add(...p)};
 const led=(x:number,y:number,z:number,w=.06,h=.025,depth=.02)=>block(w,h,depth,accent,x,y,z);
 let coverPanels:THREE.Group[]|undefined,blindPanel:THREE.Group|undefined,blindSlats:THREE.Mesh[]=[];
 switch(style){
  case 'tv':
   // Base dimensions correspond to a small screen; imported model scale provides the actual size.
   add(block(.48,.285,.037,charcoal),block(.449,.253,.008,screen,0,.004,.022),block(.451,.006,.01,edge,0,-.136,.023),led(.185,-.13,.026,.018,.008,.006));
   break;
  case 'curtain':{
   add(block(1.03,.045,.085,edge,0,0,0),block(1.0,.021,.052,shell,0,-.025,0),led(.50,-.002,.05,.028,.022,.018));
   coverPanels=[-1,1].map(side=>{const panel=new THREE.Group();for(let i=0;i<9;i++){const x=(i+.5)/9-.5,fold=block(.114,.75,.041,cloth,x,-.395,i%2===0?.022:-.01);panel.add(fold)}panel.add(block(1,.025,.06,cloth,0,-.032,.008));panel.userData.side=side;add(panel);return panel});
   break;}
  case 'blind':{
   add(block(1.01,.06,.09,edge),led(.47,0,.055,.035,.025,.014));blindPanel=new THREE.Group();
   for(let i=0;i<14;i++){const slat=block(.98,.046,.04,cloth,0,-.04-i*.052,0);blindPanel.add(slat);blindSlats.push(slat)}
   blindPanel.add(block(.99,.045,.054,edge,0,-.77,0));add(blindPanel);
   break;}
  case 'light':
   add(cylinder(.245,.245,.075,edge,0,.025,0),cylinder(.218,.218,.07,lamp,0,-.035,0),cylinder(.205,.205,.009,lamp,0,-.075,0),led(.18,.0,.13,.04,.022,.03));
   break;
  case 'climate':
   add(block(.86,.255,.21,shell),block(.78,.06,.04,edge,0,-.095,.119),block(.73,.038,.015,charcoal,0,-.084,.142),led(.31,.045,.118,.08,.026,.012));
   for(let i=0;i<7;i++)add(block(.009,.035,.013,shell,-.31+i*.103,-.084,.151));
   break;
  case 'fan':{
   add(cylinder(.19,.19,.045,edge,0,-.36,0),cylinder(.029,.029,.58,edge,0,-.05,0));
   const cage=new THREE.Mesh(new THREE.TorusGeometry(.245,.018,8,32),edge);cage.position.set(0,.27,0);add(cage,block(.08,.08,.085,charcoal,0,.27,.02));
   for(let i=0;i<3;i++){const blade=block(.105,.18,.017,shell,0,0,.015);const arm=new THREE.Group();arm.position.y=.27;arm.rotation.z=i*Math.PI*2/3;blade.position.y=.13;arm.add(blade);add(arm)}add(led(0,.24,.07,.047,.02,.012));break;}
  case 'switch':
   add(block(.22,.25,.057,shell),block(.145,.166,.034,edge,0,.02,.037),block(.13,.105,.02,shell,0,.047,.057),led(0,-.068,.061,.068,.017,.011));break;
  case 'button':
   add(block(.22,.22,.055,shell),cylinder(.068,.068,.034,edge,0,0,.039,Math.PI/2),led(0,-.078,.04,.05,.015,.01));break;
  case 'sensor':
   add(block(.23,.20,.07,shell),block(.15,.065,.015,charcoal,0,.035,.041),led(.07,.067,.049,.026,.015,.01));for(let i=0;i<4;i++)add(block(.025,.009,.01,edge,-.05+i*.032,-.056,.04));break;
  case 'speaker':
   add(block(.28,.46,.22,charcoal));for(const [y,r] of [[.08,.097],[-.105,.066]] as const)add(cylinder(r,r,.025,edge,0,y,.122,Math.PI/2),cylinder(r*.75,r*.75,.02,charcoal,0,y,.14,Math.PI/2));add(led(.09,.19,.123,.045,.013,.009));break;
  case 'camera':{
   add(block(.32,.17,.18,shell),cylinder(.075,.075,.095,charcoal,0,0,.12,Math.PI/2),cylinder(.047,.047,.01,screen,0,0,.173,Math.PI/2),block(.08,.075,.16,edge,0,-.09,-.06),led(.10,.045,.101,.03,.015,.012));break;}
  case 'vacuum':
   add(cylinder(.21,.21,.092,charcoal,0,0,0),cylinder(.194,.194,.026,shell,0,.056,0),cylinder(.062,.062,.04,edge,0,.081,-.065),cylinder(.043,.043,.014,accent,.06,.08,.072));break;
  case 'purifier':
   add(cylinder(.17,.17,.43,shell,0,0,0),cylinder(.154,.154,.035,edge,0,.22,0),cylinder(.10,.10,.014,accent,0,.242,0));for(let i=0;i<8;i++){const a=i*Math.PI/4,vent=block(.034,.17,.012,charcoal,Math.sin(a)*.168,-.09,Math.cos(a)*.168);vent.rotation.y=a;add(vent)}break;
  case 'lock':
   add(block(.16,.39,.072,charcoal),block(.115,.16,.014,screen,0,.082,.043),block(.20,.049,.047,edge,.025,-.078,.06),led(0,.165,.046,.06,.018,.012));break;
  default:
   add(block(.26,.16,.21,shell),block(.21,.042,.018,charcoal,0,.03,.116),led(.06,.03,.127,.065,.022,.01));break;
 }
 group.name=style;const meshCount=pieces.length;
 let signature='';
 function update(s?:HAState):boolean{
  const st=deviceStatus(s),raw=s?.attributes?.current_position,position=typeof raw==='number'&&Number.isFinite(raw)?THREE.MathUtils.clamp(raw,0,100):s?.state==='open'?100:s?.state==='closed'?0:undefined;
  const brightness=typeof s?.attributes?.brightness==='number'?THREE.MathUtils.clamp(s.attributes.brightness/255,0,1):1;
  const tilt=typeof s?.attributes?.current_tilt_position==='number'?THREE.MathUtils.clamp(s.attributes.current_tilt_position,0,100):undefined;
  const rgb=lightColor(s);const next=[s?.state??'',position??'',brightness,tilt??'',rgb].join('|');if(signature===next)return false;signature=next;
  accent.color.set(st.color);accent.emissive.set(st.color);accent.emissiveIntensity=st.active?.34:0;
  if(style==='tv'){screen.color.set(st.active?'#437b96':'#172d3b');screen.emissive.set(st.active?'#193f56':'#000000');screen.emissiveIntensity=st.active?.24:0}
  if(style==='light'){lamp.color.set(st.active?rgb:'#dae3ec');lamp.emissive.set(st.active?rgb:'#000000');lamp.emissiveIntensity=st.active?.15+.60*brightness:0}
  if(coverPanels){const width=position===undefined?.30:.48-.35*position/100;for(const panel of coverPanels){const side=Number(panel.userData.side);panel.scale.x=width;panel.position.x=side*(.49-width/2)}}
  if(blindPanel){blindPanel.scale.y=position===undefined?.60:1-.91*position/100;for(const slat of blindSlats)slat.rotation.x=tilt===undefined?0:(tilt/100)*Math.PI/2;}
  return true;
 }
 return {group,style,meshCount,update};
}
export function lightColor(s?:HAState){
 const a=s?.attributes??{},rgb=a.rgb_color;if(Array.isArray(rgb)&&rgb.length===3&&rgb.every(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=255))return '#'+rgb.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
 const k=typeof a.color_temp_kelvin==='number'?a.color_temp_kelvin:undefined;if(k&&Number.isFinite(k)){const t=THREE.MathUtils.clamp((k-2200)/4300,0,1);return '#'+new THREE.Color('#ffbe77').lerp(new THREE.Color('#e0edff'),t).getHexString()}return '#fff2ce';
}
function material(color:THREE.ColorRepresentation,roughness=.78){return new THREE.MeshStandardMaterial({color,roughness,metalness:.06})}
function block(w:number,h:number,d:number,m:THREE.Material,x=0,y=0,z=0){const a=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);a.position.set(x,y,z);a.castShadow=true;a.receiveShadow=true;return a}
function cylinder(top:number,bottom:number,h:number,m:THREE.Material,x=0,y=0,z=0,rotateX=0){const a=new THREE.Mesh(new THREE.CylinderGeometry(top,bottom,h,24),m);a.position.set(x,y,z);a.rotation.x=rotateX;a.castShadow=true;a.receiveShadow=true;return a}
