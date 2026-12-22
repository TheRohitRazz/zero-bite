// GeoJSON [longitude, latitude]; intended for small local delivery polygons.
const EPS=1e-10;
export function validPoint(p){return Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90}
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const on=(p,a,b)=>Math.abs(cross(a,b,p))<EPS&&p[0]>=Math.min(a[0],b[0])-EPS&&p[0]<=Math.max(a[0],b[0])+EPS&&p[1]>=Math.min(a[1],b[1])-EPS&&p[1]<=Math.max(a[1],b[1])+EPS;
export function insidePolygon(p, ring){
  if(!validPoint(p)||!Array.isArray(ring)||ring.length<4)return false;
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if(on(p,a,b))return true;
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
}
const intersects=(a,b,c,d)=>{
  if(on(a,c,d)||on(b,c,d)||on(c,a,b)||on(d,a,b))return true;
  return (cross(a,b,c)>0)!==(cross(a,b,d)>0)&&(cross(c,d,a)>0)!==(cross(c,d,b)>0);
};
export function makeRing(points,shop){
  if(!validPoint(shop)||!Array.isArray(points)||points.length<3||points.length>100||!points.every(validPoint))throw Error('Set a shop pin and 3–100 valid boundary points.');
  const pts=points.slice();
  if(JSON.stringify(pts[0])===JSON.stringify(pts.at(-1)))pts.pop();
  if(pts.length<3||new Set(pts.map(p=>p.join(','))).size!==pts.length)throw Error('Boundary contains duplicate points.');
  if(pts.some(p=>Math.abs(p[0]-shop[0])>0.5||Math.abs(p[1]-shop[1])>0.5))throw Error('Keep the boundary within the local shop area.');
  const ring=[...pts,pts[0]];
  let area=0;
  for(let i=0;i<pts.length;i++){
    const a=ring[i],b=ring[i+1];area+=(a[0]-shop[0])*(b[1]-shop[1])-(b[0]-shop[0])*(a[1]-shop[1]);
    for(let j=i+2;j<pts.length;j++){
      if(i===0&&j===pts.length-1)continue;
      if(intersects(a,b,ring[j],ring[j+1]))throw Error('Boundary crosses itself. Redraw it.');
    }
  }
  if(Math.abs(area)<EPS)throw Error('Boundary has no usable area.');
  if(!insidePolygon(shop,ring))throw Error('The shop pin must be inside the boundary.');
  return ring;
}
export const serviceable=(settings,point)=>Boolean(settings?.deliveryEnabled&&insidePolygon(point,settings.deliveryBoundary?.coordinates?.[0]));
