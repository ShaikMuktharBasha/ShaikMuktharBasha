// Choose opposite ends of the widest connected region. On the return trip,
// prefer fresh water, while allowing a narrow passage to be used twice.
function itinerary(empty) {
  const cells=new Map([...empty].map(id=>[id,id.split(',').map(Number)]));
  // Favor open lanes without disconnecting a narrow passage between regions.
  const crowding=new Map();
  for(const [id,[x,y]] of cells) {
    let walls=0;
    for(const dx of [-1,0,1]) for(const dy of [-1,0,1]) {
      if(!empty.has([x+dx,y+dy].join(','))) walls+=dx && dy ? .28 : 1;
    }
    crowding.set(id,walls*walls*.65);
  }
  function walk(start,used=new Set()) {
    const queue=[start], distance=new Map([[start,0]]), parent=new Map([[start,null]]);
    while(queue.length) {
      queue.sort((a,b)=>distance.get(b)-distance.get(a));
      const id=queue.pop(), [x,y]=cells.get(id);
      for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]) {
        const next=[x+dx,y+dy].join(',');
        if(!cells.has(next)) continue;
        const cost=distance.get(id)+(dx?1:1.08)+crowding.get(next)+(used.has(next)?2.6:0);
        if(cost >= (distance.get(next)??Infinity)) continue;
        distance.set(next,cost);
        parent.set(next,id);
        if(!queue.includes(next)) queue.push(next);
      }
    }
    return parent;
  }
  const seen=new Set();
  let best=[],span=-1;
  for(const id of cells.keys()) {
    if(seen.has(id)) continue;
    const component=[...walk(id).keys()];
    component.forEach(key=>seen.add(key));
    component.sort((a,b)=>cells.get(a)[0]-cells.get(b)[0] || cells.get(a)[1]-cells.get(b)[1]);
    const reach=cells.get(component.at(-1))[0]-cells.get(component[0])[0];
    if(reach>span || reach===span && component.length>best.length) {best=component;span=reach;}
  }
  function path(from,to,used) {
    const parent=walk(from,used), result=[];
    for(let key=to;key!==null;key=parent.get(key)) result.push(key);
    return result.reverse();
  }
  const endpoint=edge=>best.filter(id=>cells.get(id)[0]===edge)
    .reduce((a,b)=>crowding.get(a)<=crowding.get(b)?a:b);
  const left=endpoint(cells.get(best[0])[0]);
  const right=cells.get(best[0])[0]===cells.get(best.at(-1))[0]?best.at(-1):endpoint(cells.get(best.at(-1))[0]);
  const out=path(left,right);
  const back=path(right,left,new Set(out));
  return [...out,...back.slice(1,-1)].map(id=>{const [x,y]=cells.get(id);return [6.5+x*15.9,6.5+y*18];});
}

const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

function roundLap(route) {
  if(route.length<2) return route;
  const points=[];
  route.forEach((p,i)=>{
    const prev=route[(i+route.length-1)%route.length], next=route[(i+1)%route.length];
    if(dist(prev,next)===0) {
      // Two sides of a small turning circle keep the nose moving through a U-turn.
      const dx=(p[0]-prev[0])/dist(p,prev),dy=(p[1]-prev[1])/dist(p,prev);
      // Start the turn back inside the approach lane. This leaves space for
      // the tail to swing around at the outside edge of the calendar.
      const cx=p[0]-dx*6.5,cy=p[1]-dy*6.5;
      points.push([cx-dy*3,cy+dx*3],[cx+dx*3,cy+dy*3],[cx+dy*3,cy-dx*3]);
    } else points.push(p);
  });
  let curve=points;
  for(let pass=0;pass<3;pass++) curve=curve.flatMap((p,i)=>{
    const next=curve[(i+1)%curve.length];
    return [mix(p,next,.25),mix(p,next,.75)];
  });
  return curve;
}

function choreography(empty) {
  const curve=roundLap(itinerary(empty));
  const blocked=[];
  for(let x=-1;x<=54;x++) for(let y=-1;y<=7;y++) {
    if(!empty.has([x,y].join(','))) blocked.push([x*15.9,y*18]);
  }
  let angle=0;
  const frames=curve.map((p,i)=>{
    const prev=curve[(i+curve.length-1)%curve.length],next=curve[(i+1)%curve.length];
    const heading=Math.atan2(next[1]-prev[1],next[0]-prev[0])*180/Math.PI;
    angle+=((heading-angle+180)%360+360)%360-180;
    return {p,angle,size:1.52};
  });
  const length=curve.reduce((sum,p,i)=>sum+dist(p,curve[(i+1)%curve.length]),0);
  // Reserve room for the moving tail and fins throughout each interpolated
  // segment, including the maximum projected extent as the body rotates.
  frames.forEach((f,i)=>{
    const next=frames[(i+1)%frames.length];
    const delta=((next.angle-f.angle+180)%360+360)%360-180;
    const mid=(f.angle+delta/2)*Math.PI/180;
    const pad=17*Math.abs(delta)*Math.PI/360;
    const cos=Math.cos(mid),sin=Math.sin(mid);
    // Test both the calendar and the fish axes. A slanted fish can fit
    // alongside a corner even when its screen-aligned bounding box cannot.
    const axes=[[1,0],[0,1],[cos,sin],[-sin,cos]].map(([ax,ay])=>{
      const p0=f.p[0]*ax+f.p[1]*ay,p1=next.p[0]*ax+next.p[1]*ay;
      return {ax,ay,lo:Math.min(p0,p1),hi:Math.max(p0,p1),
        tile:6.5*(Math.abs(ax)+Math.abs(ay)),
        fish:14.6*Math.abs(ax*cos+ay*sin)+8*Math.abs(ay*cos-ax*sin)+pad};
    });
    let safe=1.52;
    for(const [x,y] of blocked) {
      if(Math.abs(x+6.5-f.p[0])>45 || Math.abs(y+6.5-f.p[1])>45) continue;
      let clearance=0;
      for(const {ax,ay,lo,hi,tile,fish} of axes) {
        const center=(x+6.5)*ax+(y+6.5)*ay;
        clearance=Math.max(clearance,(Math.max(center-hi,lo-center)-tile-.15)/fish);
      }
      safe=Math.min(safe,clearance);
    }
    f.size=Math.min(f.size,safe);
    next.size=Math.min(next.size,safe);
  });
  // Ease into narrow passages ahead of time, and grow gradually on the exit.
  for(const direction of [1,-1]) for(let k=0;k<2*frames.length;k++) {
    const i=direction===1?k%frames.length:frames.length-1-k%frames.length;
    const f=frames[i],next=frames[(i+direction+frames.length)%frames.length];
    next.size=Math.min(next.size,f.size+.033*dist(f.p,next.p));
  }
  return {frames,length};
}

// Each character is one coloured scale-sized pixel. The tail and near fin
// occupy separate layers so their stroke can move independently of the body.
function sprite(rows, palette) {
  return rows.map((row,y)=>[...row].map((ch,x)=>palette[ch]
    ? `<rect x="${x}" y="${y}" width="1.03" height="1.03" fill="${palette[ch]}"/>`
    : '').join('')).join('');
}
export function swimmingKoi(empty, dark) {
  if(!empty.size) return '';
  const {frames,length}=choreography(empty);
  const colors={K:dark?'#FFF4CE':'#311720', W:'#FFF7DB', C:'#FF632E', R:'#B12C17', G:'#DEA377', E:'#1F1013'};
  const bubbleColor=dark?'#93C5FD':'#38BDF8';
  const rippleColor=dark?'#FCA5A5':'#E1141A';
  const tail=sprite(['KK.....','KCK....','.KCK...','..KCCKK','...KRKK','..KCCKK','.KCK...','KCK....','KK.....'],colors);
  const body=sprite([
    '........KKKK.........',
    '......KKCCCCK........',
    '....KKWWWCCCKKK......',
    '..KKWWWWCCCRWWWKK....',
    '.KWWCCWWWCCWWCCCWKK..',
    'KGGCCCCWWWWWCCCWEEWK.',
    'KGGCCRWWCCWWCCRWEEWKK',
    '.KGGWWWWCCCWWWWWWWGK.',
    '..KKGGWWCCWWWWGGGKK..',
    '....KKGGGGGGGGGKK....',
    '......KKKKKKKKK......'
  ],colors);
  const fin=sprite(['.KKKK','KCGK.','KCK..','KK...'],colors);
  const wake=
    `<rect x="-2" y="4" width="1.8" height="1.8" rx=".6" fill="${bubbleColor}" class="koi-bubble"/>`+
    `<rect x="-4" y="7" width="1.5" height="1.5" rx=".5" fill="${bubbleColor}" class="koi-bubble" style="animation-delay:-.22s"/>`+
    `<rect x="-6" y="3" width="1.4" height="1.4" rx=".5" fill="${bubbleColor}" class="koi-bubble" style="animation-delay:-.44s"/>`+
    `<rect x="-8" y="6" width="1.2" height="1.2" rx=".5" fill="${bubbleColor}" class="koi-bubble" style="animation-delay:-.66s"/>`+
    `<rect x="-10" y="4" width="1.1" height="1.1" rx=".4" fill="${bubbleColor}" class="koi-bubble" style="animation-delay:-.88s"/>`+
    `<rect x="2" y="-1" width="22" height="14" rx="7" fill="none" stroke="${rippleColor}" stroke-width=".45" class="koi-ripple"/>`+
    `<rect x="2" y="-1" width="22" height="14" rx="7" fill="none" stroke="${rippleColor}" stroke-width=".45" class="koi-ripple" style="animation-delay:-.7s"/>`;
  const shimmer=
    `<rect x="14" y="3" width="1.1" height="1.1" fill="#FFFFFF" class="koi-shimmer"/>`+
    `<rect x="18" y="5" width="1.1" height="1.1" fill="#FFFFFF" class="koi-shimmer" style="animation-delay:-.6s"/>`+
    `<rect x="12" y="6" width="1.1" height="1.1" fill="#FFFFFF" class="koi-shimmer" style="animation-delay:-1.2s"/>`+
    `<rect x="22" y="5" width="1" height="2" fill="${colors.W}" class="koi-eye"/>`;
  const fish=`<g transform="translate(-14 -7)">${wake}<g transform="translate(0 3)"><g class="koi-tail">${tail}</g></g><g transform="translate(6 0)">${body}${shimmer}</g><g transform="translate(16 9)"><g class="koi-fin">${fin}</g></g></g>`;
  const first=frames[0];
  const transform=f=>`translate(${f.p[0].toFixed(3)}px,${f.p[1].toFixed(3)}px) rotate(${f.angle.toFixed(3)}deg) scale(${f.size.toFixed(4)})`;
  let elapsed=0;
  const lap=frames.map((f,i)=>{
    const time=elapsed,next=frames[(i+1)%frames.length];
    const bend=Math.abs(((next.angle-f.angle+180)%360+360)%360-180);
    // Cruise on the straights and take a little longer to steer around bends.
    elapsed+=(dist(f.p,next.p)/29+bend/130)/1.15;
    return {f,time};
  });
  const last=frames.at(-1);
  const endAngle=last.angle+(((first.angle-last.angle+180)%360+360)%360-180);
  const keys=length?lap.map(({f,time})=>`${(100*time/elapsed).toFixed(5)}%{transform:${transform(f)}}`).join(''):'';
  return `<style>.koi-swim{transform:${transform(first)}}
@media(prefers-reduced-motion:no-preference){
${length?`.koi-swim{animation:koi-swim ${elapsed.toFixed(2)}s linear infinite}
@keyframes koi-swim{${keys}100%{transform:${transform({...first,angle:endAngle})}}}`:''}
.koi-tail{transform-origin:7px 4.5px;animation:koi-beat .55s ease-in-out infinite}
.koi-fin{transform-origin:4px 0;animation:koi-paddle .55s ease-in-out infinite}
.koi-bubble{animation:koi-bubble 1.1s ease-out infinite}
.koi-ripple{transform-origin:13px 6px;animation:koi-ripple 1.4s ease-out infinite}
.koi-shimmer{opacity:0;animation:koi-shimmer 1.8s ease-in-out infinite}
.koi-eye{opacity:0;transform-origin:22.5px 6px;animation:koi-eye 4.2s ease-in-out infinite}
@keyframes koi-beat{0%,100%{transform:scaleX(.74) skewY(-13deg)}50%{transform:scaleX(.95) skewY(13deg)}}
@keyframes koi-paddle{0%,100%{transform:rotate(-16deg) scaleY(.74)}50%{transform:rotate(12deg) scaleY(1)}}
@keyframes koi-bubble{0%{opacity:.85;transform:translate(0,0) scale(1)}100%{opacity:0;transform:translate(-10px,-3px) scale(.3)}}
@keyframes koi-ripple{0%{opacity:.42;transform:scale(.78)}100%{opacity:0;transform:scale(1.42)}}
@keyframes koi-shimmer{0%,55%,100%{opacity:0}25%{opacity:.7}}
@keyframes koi-eye{0%,90%,100%{opacity:0}93%,96%{opacity:.95}}
}</style><g transform="translate(75 121)"><g class="koi-swim">${fish}</g></g>`;
}
