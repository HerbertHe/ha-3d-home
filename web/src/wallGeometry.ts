import * as THREE from 'three';
import type {Wall,Opening,Point} from './types';
type Vec=Point;
const add=(a:Vec,b:Vec):Vec=>[a[0]+b[0],a[1]+b[1]],sub=(a:Vec,b:Vec):Vec=>[a[0]-b[0],a[1]-b[1]],mul=(a:Vec,n:number):Vec=>[a[0]*n,a[1]*n],dot=(a:Vec,b:Vec)=>a[0]*b[0]+a[1]*b[1],cross=(a:Vec,b:Vec)=>a[0]*b[1]-a[1]*b[0],norm=(a:Vec):Vec=>{const l=Math.hypot(...a);return l>1e-9?[a[0]/l,a[1]/l]:[1,0]},perp=(a:Vec):Vec=>[-a[1],a[0]],dist=(a:Vec,b:Vec)=>Math.hypot(...sub(a,b));
function intersect(p:Vec,a:Vec,q:Vec,b:Vec):Vec|undefined{const det=cross(a,b);return Math.abs(det)<1e-5?undefined:add(p,mul(a,cross(sub(q,p),b)/det))}
export type WallEnd={plus:number;minus:number;cap:boolean};
export type WallJoins={start:WallEnd;end:WallEnd};
const tolerance=.045;
/** Local wall cross-section offsets at junctions. Mitre two-way corners,
 * join collinear runs without end faces, trim branch endpoints to the near
 * side of a through wall at a T/cross junction. The source data is unchanged. */
export function wallJoins(wall:Wall,walls:Wall[],height=wall.height,low=false):WallJoins{
 const axis=norm(sub(wall.end,wall.start)),normal=perp(axis),length=dist(wall.start,wall.end);
 function endpoint(start:boolean):WallEnd{
  const p=start?wall.start:wall.end,base=start?0:length,inward=start?axis:mul(axis,-1);
  const endpointNeighbours:{w:Wall;dir:Vec}[]=[],through:Wall[]=[];
  for(const w of walls){
   if(w===wall||w.id===wall.id||w.virtual)continue;
   if(dist(p,w.start)<=tolerance)endpointNeighbours.push({w,dir:norm(sub(w.end,w.start))});
   else if(dist(p,w.end)<=tolerance)endpointNeighbours.push({w,dir:norm(sub(w.start,w.end))});
   else{const v=sub(w.end,w.start),l=Math.hypot(...v),d=norm(v),along=dot(sub(p,w.start),d);if(along>tolerance&&along<l-tolerance&&Math.abs(cross(d,sub(p,w.start)))<=tolerance)through.push(w)}
  }
  const cap=(w:Wall)=>Math.min(w.height,low?.85:w.height)<height-.001;
  const physicalOffset=(side:number,q:Vec,b:Vec)=>{const a=add(p,mul(normal,side*wall.thickness/2)),v=intersect(a,axis,q,b);if(!v)return base;const x=dot(sub(v,wall.start),axis);return Math.abs(x-base)<=Math.max(.18,wall.thickness*3)?x:base};
  function trim(target:Wall):WallEnd {const b=norm(sub(target.end,target.start)),n=perp(b),sign=dot(inward,n)>=0?1:-1,q=add(target.start,mul(n,sign*target.thickness/2));return {plus:physicalOffset(1,q,b),minus:physicalOffset(-1,q,b),cap:cap(target)}}
  if(through.length)return trim(through.sort((a,b)=>b.thickness-a.thickness||a.id.localeCompare(b.id))[0]);
  if(endpointNeighbours.length===0)return {plus:base,minus:base,cap:true};
  const collinear=endpointNeighbours.find(n=>dot(n.dir,inward)<-.995);
  if(collinear){
   // At a four-way cross, only the deterministic primary straight pair
   // spans the junction; the perpendicular pair stops at its outer faces.
   const other=endpointNeighbours.filter(n=>Math.abs(dot(n.dir,inward))<.995);
   const crossPair=other.length>1&&other.some((n,i)=>other.slice(i+1).some(m=>dot(n.dir,m.dir)<-.995));
   if(crossPair&&other.map(n=>n.w.id).sort()[0]<[wall.id,collinear.w.id].sort()[0])return trim(other[0].w);
   return {plus:base,minus:base,cap:cap(collinear.w)}
  }
  if(endpointNeighbours.length>1)return trim(endpointNeighbours.sort((a,b)=>Math.abs(dot(a.dir,inward))-Math.abs(dot(b.dir,inward))||a.w.id.localeCompare(b.w.id))[0].w);
  const n=endpointNeighbours[0],b=n.dir;
  if(Math.abs(cross(inward,b))<.12)return {plus:base,minus:base,cap:cap(n.w)};
  const otherNormal=perp(b),sign=start?1:-1,neighborPoint=dist(p,n.w.start)<=tolerance?n.w.start:n.w.end;
  const plus=physicalOffset(1,add(neighborPoint,mul(otherNormal,-sign*n.w.thickness/2)),b);
  const minus=physicalOffset(-1,add(neighborPoint,mul(otherNormal,sign*n.w.thickness/2)),b);
  return {plus,minus,cap:cap(n.w)};
 }
 return {start:endpoint(true),end:endpoint(false)};
}
type Vertex=[number,number,number];
/** One non-indexed architectural wall mesh: front/back faces, boundary top/bottom,
 * aperture jambs and only exposed end caps. Adjacent strips share faces but never
 * add internal end walls, so glass doesn't look like stacked translucent cuboids. */
export function buildWallGeometry(wall:Wall,openings:Opening[],height:number,joins:WallJoins){
 const L=dist(wall.start,wall.end),half=wall.thickness/2,positions:number[]=[],lines:number[]=[];
 const p=(x:number,y:number,side:1|-1):Vertex=>{let u=x;if(Math.abs(x)<1e-7)u=side===1?joins.start.plus:joins.start.minus;else if(Math.abs(x-L)<1e-7)u=side===1?joins.end.plus:joins.end.minus;return [u,y,side*half]};
 const quad=(a:Vertex,b:Vertex,c:Vertex,d:Vertex)=>positions.push(...a,...b,...c,...a,...c,...d);
 const line=(a:Vertex,b:Vertex)=>lines.push(...a,...b);
 const jamb=(x:number,lo:number,hi:number,positive:boolean)=>{if(hi-lo<1e-5)return;const a=p(x,lo,-1),b=p(x,lo,1),c=p(x,hi,1),d=p(x,hi,-1);if(positive)quad(d,c,b,a);else quad(a,b,c,d)};
 const bands:{a:number;b:number;lo:number;hi:number}[]=[];
 const addBand=(a:number,b:number,lo:number,hi:number)=>{if(b-a>1e-5&&hi-lo>1e-5)bands.push({a,b,lo,hi})};
 const holes=openings.filter(o=>o.wallId===wall.id).map(o=>({a:Math.max(0,o.offset-o.width/2),b:Math.min(L,o.offset+o.width/2),lo:Math.max(0,o.bottom),hi:Math.min(height,o.bottom+o.height)})).filter(o=>o.b-o.a>1e-5&&o.hi-o.lo>1e-5).sort((a,b)=>a.a-b.a);
 let x=0;
 for(const o of holes){
  addBand(x,o.a,0,height);addBand(o.a,o.b,0,o.lo);addBand(o.a,o.b,o.hi,height);
  if(o.a>1e-5&&!holes.some(h=>h!==o&&Math.abs(h.b-o.a)<1e-5&&h.lo<=o.lo&&h.hi>=o.hi))jamb(o.a,o.lo,o.hi,true);
  if(o.b<L-1e-5&&!holes.some(h=>h!==o&&Math.abs(h.a-o.b)<1e-5&&h.lo<=o.lo&&h.hi>=o.hi))jamb(o.b,o.lo,o.hi,false);
  x=Math.max(x,o.b);
 }
 addBand(x,L,0,height);
 for(const {a,b,lo,hi} of bands){
  // Exterior side planes.
  quad(p(a,lo,1),p(b,lo,1),p(b,hi,1),p(a,hi,1));quad(p(a,lo,-1),p(a,hi,-1),p(b,hi,-1),p(b,lo,-1));
  // Physical top/bottom boundaries, including window sill and lintel.
  quad(p(a,hi,1),p(b,hi,1),p(b,hi,-1),p(a,hi,-1));quad(p(a,lo,-1),p(b,lo,-1),p(b,lo,1),p(a,lo,1));
  if(a<1e-5&&joins.start.cap)jamb(0,lo,hi,false);
  if(b>L-1e-5&&joins.end.cap)jamb(L,lo,hi,true);
  if(Math.abs(hi-height)<1e-5){line(p(a,hi,1),p(b,hi,1));line(p(a,hi,-1),p(b,hi,-1))}
 }
 const mesh=new THREE.BufferGeometry();mesh.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));mesh.computeVertexNormals();mesh.computeBoundingBox();
 const top=new THREE.BufferGeometry();top.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));
 return {mesh,top,bands,holes};
}
