import type {Floor,Point,Room,Wall} from './types';
export const snap=(x:number,step=.1)=>Number((Math.round(x/step)*step).toFixed(6));
export const len=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function inside(p:Point,polygon:Point[]){let c=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[i],b=polygon[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
export function centroid(r:Room):Point {return [r.polygon.reduce((s,p)=>s+p[0],0)/r.polygon.length,r.polygon.reduce((s,p)=>s+p[1],0)/r.polygon.length]}
export function roomAt(f:Floor,p:Point){return f.rooms.find(r=>inside(p,r.polygon))}
export function wallProjection(w:Wall,p:Point){const l=len(w.start,w.end);if(l<.00001)return {offset:0,point:w.start,distance:len(w.start,p),length:l};const offset=Math.max(0,Math.min(l,((p[0]-w.start[0])*(w.end[0]-w.start[0])+(p[1]-w.start[1])*(w.end[1]-w.start[1]))/l));const point:Point=[w.start[0]+(w.end[0]-w.start[0])*offset/l,w.start[1]+(w.end[1]-w.start[1])*offset/l];return {offset,point,distance:len(p,point),length:l}}
export function bounds(f:Floor){const ps:Point[]=[...f.rooms.flatMap(r=>r.polygon),...f.walls.flatMap(w=>[w.start,w.end]),...f.furniture.map(x=>x.position),...f.devices.map(d=>[d.position[0],d.position[2]] as Point)];if(!ps.length)return {x:0,z:0,w:10,d:8};const xs=ps.map(p=>p[0]),ys=ps.map(p=>p[1]);const x=Math.min(...xs),z=Math.min(...ys);return {x,z,w:Math.max(3,Math.max(...xs)-x),d:Math.max(3,Math.max(...ys)-z)}}
export function rectangle(a:Point,b:Point):Point[]{return [[Math.min(a[0],b[0]),Math.min(a[1],b[1])],[Math.max(a[0],b[0]),Math.min(a[1],b[1])],[Math.max(a[0],b[0]),Math.max(a[1],b[1])],[Math.min(a[0],b[0]),Math.max(a[1],b[1])]]}
