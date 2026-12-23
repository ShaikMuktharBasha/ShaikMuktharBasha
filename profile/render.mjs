import { swimmingKoi } from './koi.mjs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { themes, canvas, rect, motion, group, logo, esc, portrait, pixelName } from './svg.mjs';
import { sample, percentages, streaks } from './activity.mjs';

const local = name => new URL(name,import.meta.url);
const config = JSON.parse(await readFile(local('config.json')));
let data;
try { data = JSON.parse(await readFile(local('data/github.json'))); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (data?.username !== config.username) data = sample(config.username);
const photo = await portrait(config.photo);
await mkdir(local('cards/'),{recursive:true});
const rows = [];
const descriptionLines = (sentence,limit) => {
  const lines=[''];
  for(const word of sentence.split(/\s+/)) {
    if(lines.at(-1) && lines.at(-1).length+word.length+1>limit) lines.push('');
    lines[lines.length-1] += (lines.at(-1)?' ':'')+word;
  }
  return lines;
};
for (const [mode,p] of Object.entries(themes)) {
  let c = canvas(p);
  const t = (...args) => c.label(...args);
  const head = (...args) => c.heading(...args);
  const sampleNote = data.sample ? 'Sample data' : '';
  const rule = (x,y,w) => rect(x,y,w,1,p.border);
  async function card(id,w,h,alt,body,row,width=100,url=null) {
    await writeFile(local('cards/'+id+'-'+mode+'.svg'),await c.finish(w,h,alt,body));
    if(mode==='light') (rows[row]??=[]).push({id,width,alt,url});
    c = canvas(p);
  }

  let b=rect(30,30,340,360,p.q[0],8);
  for(let y=0;y<40;y++) for(let x=0;x<40;x++) {
    const shade=photo[y*40+x];
    const color=shade<0?p.bg:p.portrait[shade];
    b+=rect(42+x*7.9,44+y*7.9,7.55,7.55,color,.75,motion((x+y)*11));
  }
  b+=t(44,382,'@'+config.username,15,p.muted)+t(405,76,config.fullName.toUpperCase(),20,p.muted)
    +pixelName(config.name,p)+rule(405,299,827)+t(405,347,config.role,32)
    +rect(406,370,9,9,p.q[3],1)+t(427,380,config.location,20,p.muted);
  await card('header',1280,420,config.fullName+' · '+config.role+' · '+config.location,b,0);

  const { summary, focus } = config.about;
  const edu = config.education;
  b=head('About me','',630)+rule(32,69,578);
  descriptionLines(summary,48).forEach((line,i)=>b+=t(32,104+i*28,line,19));
  focus.forEach(({label,detail},i)=>{
    const y=206+i*38;
    b+=group(rect(32,y-12,12,12,p.q[4-Math.min(i,2)],2)+t(56,y,label,17,p.q[4])+t(182,y,detail,17,p.muted),i*180);
  });
  b+=rect(640,32,1,266,p.border);
  b+=rect(670,35,10,10,p.q[3],1)+t(695,49,'Education',27)+t(1248,46,edu.period,16,p.muted,'text-anchor="end"')+rule(670,69,578);
  const cgpaText='CGPA '+edu.cgpa;
  const cgpaW=cgpaText.length*9+24;
  b+=group(
    t(670,110,edu.institution,24)+
    rect(1248-cgpaW,85,cgpaW,34,p.q[0],6)+t(1248-cgpaW/2,108,cgpaText,15,p.q[4],'text-anchor="middle"')+
    t(670,138,edu.fullInstitution,15,p.muted),
    120
  );
  b+=group(
    t(670,178,edu.degree,19)+
    rect(670,197,9,9,p.q[3],1)+t(690,207,edu.location,16,p.muted),
    260
  );
  b+=rule(670,236,578);
  let tagX=670;
  edu.coursework.forEach((course,i)=>{
    const w=course.length*9+22;
    b+=group(rect(tagX,254,w,34,p.q[0],5)+t(tagX+w/2,277,course,15,p.muted,'text-anchor="middle"'),380+i*120);
    tagX+=w+10;
  });
  const aboutAlt='About me. '+summary+' Education. '+edu.degree+', '+edu.institution+' ('+edu.period+'), CGPA '+edu.cgpa+'.';
  await card('about',1280,326,aboutAlt,b,1);

  b=head('Technology stack');
  config.stack.slice(0,16).forEach((name,i)=>{
    const x=32+i%8*154,y=78+Math.floor(i/8)*151;
    b+=group(rect(x,y,137,137,p.q[0],8)+logo(name,x+47,y+25,42,p.q[4])+t(x+68.5,y+105,name,Math.min(18,195/name.length),p.ink,'text-anchor="middle"'),i*85,'flip');
  });
  await card('stack',1280,98+Math.ceil(config.stack.length/8)*151,'Stack. '+config.stack.join(', '),b,2);

  const stats=[['Commits',data.commits],['PRs',data.prs],['Issues',data.issues],['Stars',data.stars],['Repos',data.repos]];
  b=head('GitHub activity',sampleNote,630)+rule(32,69,566);
  const max=Math.max(1,...stats.map(s=>s[1]));
  stats.forEach(([name,n],i)=>{
    const height=n?Math.max(1,Math.round(9*Math.log1p(n)/Math.log1p(max))):0;
    const x=47+i*115;
    for(let j=0;j<height;j++) for(let k=0;k<4;k++) b+=rect(x+k*18,253-j*18,15,15,p.q[j===height-1?4:j%3+1],2,motion(i*95+j*85+k*16,'drop'));
    b+=t(x+33,250-height*18,n.toLocaleString('en-US'),21,p.ink,'text-anchor="middle"')+t(x+33,299,name,18,p.muted,'text-anchor="middle"');
  });
  b+=t(32,340,'Activity · past year   /   Stars & repos · all time',16,p.muted);
  await card('stats',630,364,[sampleNote,...stats.map(([key,n])=>key+' '+n)].filter(Boolean).join(', '),b,3,49);

  const langs=percentages(data.languages);
  const palette=[p.q[4],p.q[3],p.q[2],p.q[1],p.muted,p.ink];
  b=head('Languages',sampleNote,630)+rule(32,69,566);
  const squares = langs.flatMap((lang,i)=>Array(lang.percent).fill(palette[i]));
  for(let i=0;i<100;i++) b+=rect(32+i%10*22,91+Math.floor(i/10)*22,18,18,squares[i]??p.q[0],3,motion(i*15));
  langs.forEach(({name,percent},i)=>{
    const y=110+i*36;
    b+=rect(280,y-14,13,13,palette[i],2)+t(306,y,name,Math.min(20,335/name.length))+t(594,y,percent+'%',20,p.muted,'text-anchor="end"');
  });
  if(!langs.length) b+=t(280,161,'No language data',20,p.muted);
  b+=t(32,340,'Share of public repository bytes',16,p.muted);
  await card('languages',630,364,[sampleNote,'Language share',...langs.map(l=>l.name+' '+l.percent+'%')].filter(Boolean).join(', '),b,3,49);

  const {current,longest}=streaks(data.days);
  b=head('Contribution calendar',sampleNote || data.asOf)+rule(32,70,1216);
  const first=new Date(data.days[0].date+'T00:00:00Z').getUTCDay();
  const levels=['NONE','FIRST_QUARTILE','SECOND_QUARTILE','THIRD_QUARTILE','FOURTH_QUARTILE'];
  const emptyDays=new Set();
  let lastMonth='';
  data.days.forEach((day,i)=>{
    const col=Math.floor((first+i)/7),x=75+col*15.9,y=121+(first+i)%7*18;
    if(day.contributionCount===0) emptyDays.add([col,(first+i)%7].join(','));
    const month=day.date.slice(0,7);
    if(month!==lastMonth && (i===0 || col>2) && i<data.days.length-12) {
      b+=t(x,102,new Date(day.date+'T00:00:00Z').toLocaleString('en',{month:'short',timeZone:'UTC'}),14,p.muted);
      lastMonth=month;
    }
    b+=rect(x,y,13,13,p.q[Math.max(0,levels.indexOf(day.contributionLevel))],2,motion(col*16));
    const j=longest.indexOf(day.date);
    if(j>=0) b+=rect(x,y,13,13,p.q[4],2,`stroke="${p.ink}" stroke-width="1" `+motion(1200+j*1200/longest.length,'lit'));
  });
  b+=swimmingKoi(emptyDays,mode==='dark');
  for(const [i,d] of ['Mon','Wed','Fri'].entries()) b+=t(29,151+i*36,d,14,p.muted);
  b+=t(32,291,'Less',15,p.muted)+p.q.map((color,i)=>rect(84+i*20,278,15,15,color,2)).join('')+t(194,291,'More',15,p.muted)+t(917,291,'Outlined squares · longest streak',15,p.muted,'text-anchor="end"')+rect(946,88,1,212,p.border);
  const range = dates => dates.length ? dates[0]+(dates.length>1?' — '+dates.at(-1):'') : 'No active days';
  const summaries=[['Contributions',data.total,data.days[0].date+' — '+data.asOf],['Current streak',current.length+'d',range(current)],['Longest streak',longest.length+'d',range(longest)]];
  summaries.forEach(([name,value,dates],i)=>{
    const y=112+i*77;
    b+=t(970,y,name,17,p.muted)+t(1247,y,value,27,p.ink,'text-anchor="end"')+t(970,y+28,dates,15,p.muted);
  });
  await card('streak',1280,322,[sampleNote,...summaries.map(s=>s.join(' '))].filter(Boolean).join(', '),b,4);

  await card('projects',1280,80,'Selected repositories',group(head('Selected repositories','github.com/'+config.username),0,'lit'),5);
  for(const [i,project] of config.projects.entries()) {
    const lines=descriptionLines(project.description,46);
    b=group(logo('GitHub',30,28,25,p.q[4])+t(68,51,project.name,Math.min(28,770/project.name.length))+t(600,50,'↗',27,p.muted,'text-anchor="end"'),100);
    lines.forEach((line,j)=>b+=t(32,100+j*30,line,20));
    const y=132+Math.max(3,lines.length)*30;
    b+=rule(32,y-27,566)+rect(32,y-3,11,11,p.q[4],2)+t(56,y+8,project.language,17,p.muted);
    let right=598;
    for(const tag of [...project.tags].reverse()) {
      const width=tag.length*9+20;
      right-=width;
      b+=group(rect(right,y-14,width,32,p.q[0],4)+t(right+width/2,y+8,tag,15,p.muted,'text-anchor="middle"'),300+right);
      right-=8;
    }
    await card('project-'+(i+1),630,y+42,project.name+'. '+project.description+' '+project.language,b,6+Math.floor(i/2),49,project.url);
  }
  for(const [i,link] of config.links.entries()) {
    b=group(logo(link.name,24,27,30,link.url?p.q[4]:p.muted)+t(72,50,link.name,24,link.url?p.ink:p.muted)+(link.url?t(265,49,'↗',23,p.muted):''),i*100,'flip');
    await card('link-'+(i+1),300,84,link.name+(link.url?'':' (profile URL pending)'),b,8,23,link.url);
  }
}
function picture({id,width,alt,url}) {
  const path='profile/cards/'+id;
  const img=`<picture><source media="(prefers-color-scheme: dark)" srcset="${path}-dark.svg"><img src="${path}-light.svg" width="${width}%" alt="${esc(alt)}"></picture>`;
  return url?`<a href="${esc(url)}">${img}</a>`:img;
}
await writeFile(local('../README.md'),rows.map(row=>'<p align="center">\n'+row.map(picture).join('\n')+'\n</p>').join('\n\n')+'\n');
console.log('Rendered '+rows.flat().length*2+' SVGs'+(data.sample?' with labeled sample activity.':'.'));
