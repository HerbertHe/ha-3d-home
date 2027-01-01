import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Control} from '../src/Control';
import {controlAvailable,displayState,sliderPayload,sliderSpec,capability} from '../src/controlModel';
import type {HAState} from '../src/types';
function render(domain:string,state:string,attributes:Record<string,unknown>={},readOnly=false,connected=true){
 const id=domain+'.fixture';
 return renderToStaticMarkup(React.createElement(Control,{device:{entityId:id,name:'测试设备'},states:{[id]:{state,attributes}},connected,readOnly}));
}
test('lighting and switches expose actual supported brightness and Kelvin color temperature only',()=>{
 const x=render('light','on',{supported_color_modes:['color_temp'],brightness:128,color_temp_kelvin:3500,min_color_temp_kelvin:2200,max_color_temp_kelvin:6500});
 for(const label of ['亮度','色温','关闭'])assert.ok(x.includes(label));
 assert.ok(x.includes('3500 K'));assert.ok(!render('light','off',{supported_color_modes:['onoff']}).includes('type="range"'));
 assert.ok(render('switch','off').includes('测试设备 开启'));
});
test('cover independently supports travel and tilt, never enables sensitive door control',()=>{
 const x=render('cover','open',{supported_features:255,current_position:50,current_tilt_position:35});
 for(const label of ['开启','停止','关闭','开合位置','叶片角度','打开叶片','停止叶片','关闭叶片'])assert.ok(x.includes(label));
 assert.ok(!render('cover','closed',{supported_features:3}).includes('开合位置'));
 assert.equal(controlAvailable('cover',{state:'closed',attributes:{device_class:'garage'}},true),false);
 assert.equal(controlAvailable('cover',{state:'closed',attributes:{device_class:'curtain'}},true),true);
});
test('media player bit 128 is power-on, not 512; real source and volume features',()=>{
 const x=render('media_player','playing',{supported_features:128|256|1|4|2048|1024,volume_level:.17,source_list:['HDMI'],source:'HDMI'});
 for(const label of ['开启','暂停','关闭','音量','输入源','HDMI','音量 −','音量 +'])assert.ok(x.includes(label));
 assert.ok(!render('media_player','off',{supported_features:512}).includes('测试设备 开启'));
 assert.ok(render('media_player','paused',{supported_features:16384}).includes('测试设备 播放'));
});
test('climate, fan, humidifier, vacuum expose only capability-informed controls',()=>{
 let x=render('climate','cool',{supported_features:9,hvac_modes:['cool','dry','off'],fan_modes:['auto','low'],fan_mode:'auto',temperature:25,min_temp:16,max_temp:30,target_temp_step:.5});for(const t of ['模式','目标温度','风速','制冷'])assert.ok(x.includes(t));
 assert.ok(!render('climate','cool',{supported_features:0,temperature:25,min_temp:16,max_temp:30}).includes('目标温度'));
 x=render('fan','on',{supported_features:9,percentage:50,percentage_step:5,preset_modes:['auto'],preset_mode:'auto'});assert.ok(x.includes('风速')&&x.includes('预设风速'));
 x=render('humidifier','on',{humidity:55,min_humidity:30,max_humidity:80});assert.ok(x.includes('55%')&&x.includes('目标湿度'));
 x=render('vacuum','cleaning',{supported_features:8192|4|8|16});for(const t of ['开始','暂停','停止','回充'])assert.ok(x.includes(t));
});
test('safe read-only, unknown, offline, sensors, scenes and stateless buttons',()=>{
 assert.ok(!render('light','on',{supported_color_modes:['brightness'],brightness:180},true).includes('<button'));
 assert.ok(render('light','on',{},false,false).includes('disabled=""'));
 assert.equal(controlAvailable('button',{state:'unknown'},true),true);
 assert.equal(controlAvailable('scene',{state:'unknown'},true),true);
 assert.equal(controlAvailable('light',{state:'unknown'},true),false);
 assert.equal(controlAvailable('scene',{state:'unavailable'},true),false);
 assert.ok(render('button','unknown').includes('发送指令'));assert.ok(render('scene','unknown').includes('激活场景'));
 assert.ok(render('sensor','21.5',{unit_of_measurement:'°C'}).includes('21.5 °C'));
 assert.ok(render('binary_sensor','on',{device_class:'motion'}).includes('检测到活动'));
 for(const domain of ['camera','lock','alarm_control_panel','person','weather','sensor','binary_sensor'])assert.ok(!render(domain,'on').includes('<button'));
});
test('slider bounds and payloads refuse fake/invalid values and match HA integer and fractional units',()=>{
 assert.equal(sliderSpec(null,0,100),null);assert.equal(sliderSpec(110,0,100),null);assert.equal(sliderSpec(0,0,0),null);
 assert.deepEqual(sliderSpec(20.5,16,30,.5),{value:20.5,min:16,max:30,step:.5});
 assert.deepEqual(sliderPayload('brightness',50,0,100),{brightness:128});
 assert.deepEqual(sliderPayload('volume_level',17,0,100),{volume_level:.17});
 assert.deepEqual(sliderPayload('percentage',50.5,0,100),{percentage:51});
 assert.deepEqual(sliderPayload('temperature',20.5,16,30),{temperature:20.5});
 assert.equal(sliderPayload('position',110,0,100),null);assert.equal(capability({},4),false);assert.equal(capability({supported_features:4},4),true);assert.equal(displayState('sensor',{state:'unavailable',attributes:{unit_of_measurement:'°C'}}),'不可用');
});

test('RGB capability presents one explicit color picker and apply button, never for on/off-only or read-only',()=>{
 const rgb=render('light','on',{supported_color_modes:['rgb'],rgb_color:[30,80,120],brightness:150});assert.ok(rgb.includes('type="color"'));assert.ok(rgb.includes('#1e5078'));assert.ok(rgb.includes('应用颜色'));
 assert.ok(!render('light','on',{supported_color_modes:['color_temp']}).includes('type="color"'));assert.ok(!render('light','on',{supported_color_modes:['rgb']},true).includes('type="color"'));
});
