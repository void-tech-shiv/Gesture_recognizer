export function handBox(points,width,height){
 if(!points?.length)return null;
 const clamp=(v,max)=>Math.max(0,Math.min(max,v));
 const xs=points.map(p=>p.x*width),ys=points.map(p=>p.y*height);
 const x=clamp(Math.min(...xs),width),y=clamp(Math.min(...ys),height);
 return {x,y,width:clamp(Math.max(...xs),width)-x,height:clamp(Math.max(...ys),height)-y};
}
export function gestureLabel(categories,threshold){
 const c=categories?.[0];
 return c&&c.categoryName!=='None'&&c.score>=threshold?c.categoryName:'Unknown';
}
export function mean(samples){return samples.length?samples.reduce((a,b)=>a+b,0)/samples.length:0;}
