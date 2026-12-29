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
  const rawCurve=roundLap(itinerary(empty));
  // Start the lap heading rightward into the calendar rather than mid-U-turn.
  const startIdx=Math.max(0,rawCurve.findIndex((p,i)=>{
    const prev=rawCurve[(i+rawCurve.length-1)%rawCurve.length],next=rawCurve[(i+1)%rawCurve.length];
    return next[0]>p[0] && Math.abs(Math.atan2(next[1]-prev[1],next[0]-prev[0]))<0.18;
  }));
  const curve=[...rawCurve.slice(startIdx),...rawCurve.slice(0,startIdx)];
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
function sprite(rows, palette, xOffset=0) {
  return rows.map((row,y)=>[...row].map((ch,x)=>palette[ch]
    ? `<rect x="${x+xOffset}" y="${y}" width="1.05" height="1.05" fill="${palette[ch]}"/>`
    : '').join('')).join('');
}
export function swimmingKoi(empty, dark) {
  if(!empty.size) return '';
  const {frames,length}=choreography(empty);
  const colors={K:dark?'#FFF4CE':'#311720', W:'#FFF7DB', C:'#FF632E', R:'#B12C17', G:'#DEA377', E:'#1F1013', S:'#FFE8B3', D:dark?'#FFF4CE':'#4A2229'};
  const waterTint=dark?'#7DD3FC':'#38BDF8';
  const rippleTint=dark?'#BAE6FD':'#0EA5E9';
  const bubbleStroke=dark?'#E0F2FE':'#38BDF8';
  const shadowFill=dark?'#000000':'#3B1D1A';
  const tail=sprite(['KK.....','KCK....','.KCK...','..KCCKK','...KRKK','..KCCKK','.KCK...','KCK....','KK.....'],colors);
  const bodyRows=[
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
  ];
  // Split into overlapping rear (cols 0..9) and front/head (cols 8..20) for organic S-wave flexion.
  const rearBody=sprite(bodyRows.map(r=>r.slice(0,10)),colors,0);
  const frontBody=sprite(bodyRows.map(r=>r.slice(8)),colors,8);
  const finR=sprite(['.KKKK','KCGK.','KCK..','KK...'],colors);
  const finL=sprite(['KK...','KCK..','KCGK.','.KKKK'],colors);
  const dorsal=sprite(['..CCCCCC..','.CWWWWWCC.'],{W:colors.W,C:colors.C});
  const whiskers=`<path d="M20.6 5.2 Q22.0 4.0 22.7 4.6 M20.6 7.0 Q22.0 8.2 22.7 7.6" fill="none" stroke="${colors.K}" stroke-width=".42" stroke-linecap="round"/>`;
  const eyeGlint=`<circle cx="17.8" cy="5.35" r=".32" fill="#FFFFFF" opacity=".92"/><circle cx="17.8" cy="6.35" r=".32" fill="#FFFFFF" opacity=".92"/>`;
  const sheen=`<ellipse cx="14.5" cy="4.6" rx="4.2" ry="1.0" fill="#FFFFFF" class="koi-sheen"/>`;
  const shadow=`<ellipse cx="14" cy="5.5" rx="10.2" ry="4.0" fill="${shadowFill}" class="koi-shadow"/>`;
  const bowWake=
    `<path d="M23.5 4.4 Q15 0.2 5 -1.6" fill="none" stroke="${waterTint}" stroke-width=".48" stroke-linecap="round" class="koi-wake"/>`+
    `<path d="M23.5 6.6 Q15 10.8 5 12.6" fill="none" stroke="${waterTint}" stroke-width=".48" stroke-linecap="round" class="koi-wake"/>`+
    `<path d="M2.5 2.4 Q-1.5 1.2 -4.2 2.2" fill="none" stroke="${rippleTint}" stroke-width=".36" stroke-linecap="round" class="koi-swirl"/>`+
    `<path d="M2.5 8.6 Q-1.5 9.8 -4.2 8.8" fill="none" stroke="${rippleTint}" stroke-width=".36" stroke-linecap="round" class="koi-swirl" style="animation-delay:-.45s"/>`;
  const ripples=
    `<ellipse cx="17" cy="5.5" rx="9.2" ry="4.8" fill="none" stroke="${rippleTint}" stroke-width=".4" class="koi-ripple"/>`+
    `<ellipse cx="17" cy="5.5" rx="9.2" ry="4.8" fill="none" stroke="${rippleTint}" stroke-width=".4" class="koi-ripple" style="animation-delay:-.6s"/>`+
    `<ellipse cx="17" cy="5.5" rx="9.2" ry="4.8" fill="none" stroke="${rippleTint}" stroke-width=".4" class="koi-ripple" style="animation-delay:-1.2s"/>`;
  const bubbles=
    `<circle cx="-1" cy="4.8" r=".78" fill="#FFFFFF" fill-opacity=".3" stroke="${bubbleStroke}" stroke-width=".35" class="koi-bubble"/>`+
    `<circle cx="-3.2" cy="6.3" r=".62" fill="#FFFFFF" fill-opacity=".25" stroke="${bubbleStroke}" stroke-width=".32" class="koi-bubble" style="animation-delay:-.32s"/>`+
    `<circle cx="-5.4" cy="4.3" r=".58" fill="#FFFFFF" fill-opacity=".22" stroke="${bubbleStroke}" stroke-width=".3" class="koi-bubble" style="animation-delay:-.64s"/>`+
    `<circle cx="-7.2" cy="5.9" r=".5" fill="#FFFFFF" fill-opacity=".2" stroke="${bubbleStroke}" stroke-width=".28" class="koi-bubble" style="animation-delay:-.96s"/>`+
    `<circle cx="-9" cy="4.9" r=".42" fill="#FFFFFF" fill-opacity=".18" stroke="${bubbleStroke}" stroke-width=".25" class="koi-bubble" style="animation-delay:-1.28s"/>`;
  const fish=
    `<g transform="translate(-14 -7)">`+
      ripples+bowWake+shadow+bubbles+
      `<g class="koi-rear"><g transform="translate(0 3)"><g class="koi-tail">${tail}</g></g><g transform="translate(6 0)">${rearBody}</g></g>`+
      `<g class="koi-head"><g transform="translate(16 -2)"><g class="koi-fin-l">${finL}</g></g><g transform="translate(16 9)"><g class="koi-fin-r">${finR}</g></g><g transform="translate(6 0)">${frontBody}${whiskers}${eyeGlint}${sheen}</g><g transform="translate(11 4.5)" opacity=".78"><g class="koi-dorsal">${dorsal}</g></g></g>`+
    `</g>`;
  // Ambient pond water layer: gentle caustic shimmer + surface ripples + sparkles along open water.
  const pondSpots=frames.length?[0,1,2,3,4].map(i=>frames[Math.floor((i+.35)*frames.length/5)].p):[];
  const pondEffects=
    `<defs>`+
      `<clipPath id="pond-clip"><rect x="0" y="0" width="843" height="126" rx="4"/></clipPath>`+
      `<linearGradient id="pond-caustic" x1="0%" y1="0%" x2="100%" y2="0%">`+
        `<stop offset="0%" stop-color="${waterTint}" stop-opacity="0"/>`+
        `<stop offset="50%" stop-color="${waterTint}" stop-opacity="${dark?.14:.16}"/>`+
        `<stop offset="100%" stop-color="${waterTint}" stop-opacity="0"/>`+
      `</linearGradient>`+
    `</defs>`+
    `<g clip-path="url(#pond-clip)">`+
      `<rect x="-260" y="-20" width="220" height="166" fill="url(#pond-caustic)" transform="skewX(-24)" class="pond-caustic"/>`+
      `<rect x="-260" y="-20" width="160" height="166" fill="url(#pond-caustic)" transform="skewX(-24)" class="pond-caustic" style="animation-delay:-3.8s"/>`+
      pondSpots.map(([px,py],i)=>{
        const x=px.toFixed(1),y=py.toFixed(1),d=(i*1.1).toFixed(1),sd=(i*.85).toFixed(2);
        return `<g transform="translate(${x} ${y})">`+
          `<circle cx="0" cy="0" r="3" fill="none" stroke="${rippleTint}" stroke-width=".6" class="pond-ripple" style="animation-delay:-${d}s"/>`+
          `<circle cx="0" cy="0" r="3" fill="none" stroke="${waterTint}" stroke-width=".45" class="pond-ripple" style="animation-delay:-${(i*1.1+1.8).toFixed(1)}s"/>`+
          `<path d="M-2.4 0 L0 -0.7 L2.4 0 L0 0.7 Z M0 -2.4 L0.7 0 L0 2.4 L-0.7 0 Z" fill="${waterTint}" class="pond-sparkle" style="animation-delay:-${sd}s"/>`+
        `</g>`;
      }).join('')+
    `</g>`;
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
  return `<style>.koi-swim{transform:${transform(first)}}.koi-sheen{opacity:.12}.koi-shadow{opacity:${dark?.3:.16}}.pond-ripple,.pond-sparkle,.pond-caustic{opacity:0}
@media(prefers-reduced-motion:no-preference){
${length?`.koi-swim{animation:koi-swim ${elapsed.toFixed(2)}s linear infinite}
@keyframes koi-swim{${keys}100%{transform:${transform({...first,angle:endAngle})}}}`:''}
.koi-head{transform-origin:19px 5.5px;animation:koi-yaw .9s ease-in-out infinite}
.koi-rear{transform-origin:15px 5.5px;animation:koi-flex .9s ease-in-out infinite;animation-delay:-.76s}
.koi-tail{transform-origin:7px 4.5px;animation:koi-beat .9s ease-in-out infinite;animation-delay:-.62s}
.koi-dorsal{transform-origin:5px 1.5px;animation:koi-dorsal .9s ease-in-out infinite;animation-delay:-.74s}
.koi-fin-l{transform-origin:3px 3px;animation:koi-paddle-l .9s ease-in-out infinite}
.koi-fin-r{transform-origin:4px 0;animation:koi-paddle-r .9s ease-in-out infinite;animation-delay:-.45s}
.koi-bubble{animation:koi-bubble 1.6s ease-out infinite}
.koi-ripple{transform-origin:17px 5.5px;animation:koi-ripple 1.8s ease-out infinite}
.koi-wake{animation:koi-wake 1.4s ease-in-out infinite}
.koi-swirl{animation:koi-swirl .9s ease-out infinite}
.koi-sheen{animation:koi-sheen 2.4s ease-in-out infinite}
.koi-shadow{transform-origin:14px 5.5px;animation:koi-shadow .9s ease-in-out infinite}
.pond-caustic{opacity:1;animation:pond-caustic 7.6s linear infinite}
.pond-ripple{animation:pond-ripple 5.4s ease-out infinite}
.pond-sparkle{animation:pond-sparkle 4.2s ease-in-out infinite}
@keyframes koi-yaw{0%,100%{transform:rotate(1.6deg)}50%{transform:rotate(-1.6deg)}}
@keyframes koi-flex{0%,100%{transform:rotate(-4.2deg)}50%{transform:rotate(4.2deg)}}
@keyframes koi-beat{0%,100%{transform:scaleX(.78) skewY(-14deg)}50%{transform:scaleX(.96) skewY(14deg)}}
@keyframes koi-dorsal{0%,100%{transform:skewY(-6deg) scaleY(.92)}50%{transform:skewY(6deg) scaleY(1)}}
@keyframes koi-paddle-l{0%,100%{transform:rotate(-12deg) scaleY(.78)}50%{transform:rotate(8deg) scaleY(1)}}
@keyframes koi-paddle-r{0%,100%{transform:rotate(12deg) scaleY(.78)}50%{transform:rotate(-8deg) scaleY(1)}}
@keyframes koi-bubble{0%{opacity:.78;transform:translate(0,0) scale(.85)}50%{opacity:.45;transform:translate(-5px,0) scale(1)}100%{opacity:0;transform:translate(-11px,0) scale(.4)}}
@keyframes koi-ripple{0%{opacity:.34;transform:scale(.76)}100%{opacity:0;transform:scale(1.52)}}
@keyframes koi-wake{0%,100%{opacity:.18;transform:scaleY(.92)}50%{opacity:.44;transform:scaleY(1.06)}}
@keyframes koi-swirl{0%{opacity:.5;transform:translateX(0) scale(.9)}100%{opacity:0;transform:translateX(-4.5px) scale(1.15)}}
@keyframes koi-sheen{0%,100%{opacity:.08;transform:translateX(-.8px)}50%{opacity:.26;transform:translateX(.8px)}}
@keyframes koi-shadow{0%,100%{transform:scale(1)}50%{transform:scale(.96)}}
@keyframes pond-caustic{0%{transform:skewX(-24deg) translateX(0)}100%{transform:skewX(-24deg) translateX(1320px)}}
@keyframes pond-ripple{0%{opacity:0;transform:scale(.3)}12%{opacity:${dark?.32:.38}}100%{opacity:0;transform:scale(3.6)}}
@keyframes pond-sparkle{0%,60%,100%{opacity:0;transform:scale(.5) rotate(0deg)}75%{opacity:${dark?.48:.55};transform:scale(1.05) rotate(22deg)}}
}</style><g transform="translate(75 121)">${pondEffects}<g class="koi-swim">${fish}</g></g>`;
}
