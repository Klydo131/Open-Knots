import {philippines} from './philippines.mjs';
import {officeLocations} from './directory-map.mjs';

// Orthographic projection of an extruded geographic outline, independent of member data.
export function atlas(canvas, angle, selected, tilt) {
  const c=canvas.getContext('2d');
  canvas.width=960;canvas.height=880;
  c.fillStyle='#0a2340'; c.fillRect(0,0,960,880);
  const a=angle*Math.PI/180,t=tilt*Math.PI/180;
  function point(lon,lat,z=0){
    const x=(lon-122)*42,y=(12.6-lat)*43;
    return [480+x*Math.cos(a)-y*Math.sin(a),436+(x*Math.sin(a)+y*Math.cos(a))*Math.cos(t)-z*Math.sin(t)];
  }
  const grid=new Path2D();
  for(let i=-20;i<=20;i++){
    grid.moveTo(...point(122+i,-10));grid.lineTo(...point(122+i,35));
    grid.moveTo(...point(100,12+i));grid.lineTo(...point(145,12+i));
  }
  c.strokeStyle='#ffffff15';c.stroke(grid);
  const islands=new Path2D();
  for(const polygon of philippines) for(const ring of polygon){
    ring.forEach(([x,y],i)=>islands[i?'lineTo':'moveTo'](...point(x,y)));
    islands.closePath();
  }
  for(let z=-24;z<=0;z++){
    c.save();c.translate(0,-z*Math.sin(t));c.fillStyle=z===0?'#78e2ca':'#227c89';
    c.fill(islands,'evenodd');c.restore();
  }
  const hits=officeLocations.map(({lon,lat,code},i)=>{
    const [x,y]=point(lon,lat);
    c.strokeStyle=i===selected?'#ffda87':'white';c.lineWidth=3;
    c.beginPath();c.moveTo(x,y);c.lineTo(x,y-36);c.stroke();
    c.beginPath();c.arc(x,y-36,i===selected?15:9,0,2*Math.PI);c.fillStyle=i===selected?'#ffbc50':'#153358';c.fill();c.stroke();
    return {x,y:y-36,code};
  });
  const p=hits[selected];
  c.fillStyle='#fff';c.font='bold 32px sans-serif';c.fillText(p.code,p.x+25,p.y+9);
  return hits;
}
