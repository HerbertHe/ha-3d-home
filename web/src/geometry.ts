import type {Floor,Point,Room,Wall} from './types';
export const snap=(x:number,step=.1)=>Number((Math.round(x/step)*step).toFixed(6));
export const len=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function inside(p:Point,polygon:Point[]){let c=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[i],b=polygon[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
export function centroid(r:Room):Point {return [r.polygon.reduce((s,p)=>s+p[0],0)/r.polygon.length,r.polygon.reduce((s,p)=>s+p[1],0)/r.polygon.length]}
export function roomAt(f:Floor,p:Point){return f.rooms.find(r=>inside(p,r.polygon))}
export function wallProjection(w:Wall,p:Point){const l=len(w.start,w.end);if(l<.00001)return {offset:0,point:w.start,distance:len(w.start,p),length:l};const offset=Math.max(0,Math.min(l,((p[0]-w.start[0])*(w.end[0]-w.start[0])+(p[1]-w.start[1])*(w.end[1]-w.start[1]))/l));const point:Point=[w.start[0]+(w.end[0]-w.start[0])*offset/l,w.start[1]+(w.end[1]-w.start[1])*offset/l];return {offset,point,distance:len(p,point),length:l}}
export function bounds(f:Floor){const ps:Point[]=[...f.rooms.flatMap(r=>r.polygon),...f.walls.flatMap(w=>[w.start,w.end]),...f.furniture.map(x=>x.position),...f.devices.map(d=>[d.position[0],d.position[2]] as Point)];if(!ps.length)return {x:0,z:0,w:10,d:8};const xs=ps.map(p=>p[0]),ys=ps.map(p=>p[1]);const x=Math.min(...xs),z=Math.min(...ys);return {x,z,w:Math.max(3,Math.max(...xs)-x),d:Math.max(3,Math.max(...ys)-z)}}
export function rectangle(a:Point,b:Point):Point[]{return [[Math.min(a[0],b[0]),Math.min(a[1],b[1])],[Math.max(a[0],b[0]),Math.min(a[1],b[1])],[Math.max(a[0],b[0]),Math.max(a[1],b[1])],[Math.min(a[0],b[0]),Math.max(a[1],b[1])]]}

/** Choose a readable label anchor outside furniture footprints and device markers.
 * Candidate search is bounded; geometry stays unchanged. */
export function roomLabelPoint(room:Room,floor:Floor):Point {
 const c=centroid(room),xs=room.polygon.map(p=>p[0]),ys=room.polygon.map(p=>p[1]);
 const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
 const furniture=floor.furniture.filter(f=>f.roomId===room.id),devices=floor.devices.filter(d=>d.roomId===room.id);
 const hw=Math.min(.72,Math.max(.28,Array.from(room.name).length*.11)),hh=.22;
 const candidates:Point[]=[c];for(let i=1;i<=7;i++)for(let j=1;j<=7;j++)candidates.push([xmin+(xmax-xmin)*i/8,ymin+(ymax-ymin)*j/8]);
 let best:Point|undefined,bestScore=-Infinity;
 for(const p of candidates){
  if(![p,[p[0]-hw,p[1]-.24],[p[0]+hw,p[1]-.24],[p[0]-hw,p[1]+hh],[p[0]+hw,p[1]+hh]].every(q=>inside(q as Point,room.polygon)))continue;
  let penalty=0;
  for(const f of furniture){const a=f.rotation*Math.PI/180,dx=p[0]-f.position[0],dy=p[1]-f.position[1],x=Math.cos(a)*dx+Math.sin(a)*dy,y=-Math.sin(a)*dx+Math.cos(a)*dy;if(Math.abs(x)<f.width/2+hw+.08&&Math.abs(y)<f.depth/2+hh+.12)penalty+=12}
  for(const d of devices)if(Math.abs(p[0]-d.position[0])<hw+.24&&Math.abs(p[1]-d.position[2])<hh+.24)penalty+=20;
  const score=-penalty-len(p,c);if(score>bestScore){best=p;bestScore=score}
 }
 return best??candidates.find(p=>inside(p,room.polygon))??c;
}
