import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as icons from 'simple-icons';

export const themes = {
  light: { bg:'#FBF3EC', border:'#EAD3CC', ink:'#1E0B0C', muted:'#7A5E5A', q:['#F1E2DD','#F7C6BF','#F08A80','#E1141A','#9A0B10'], portrait:['#291C20','#503233','#815248','#AE7161','#D1977D','#ECBA9C','#FAD9BF'] },
  dark: { bg:'#140A0B', border:'#2E1A1C', ink:'#FBF3EC', muted:'#A98F8B', q:['#24100F','#5A0D12','#9A1218','#E1141A','#FF5A5E'], portrait:['#39282C','#624144','#946051','#BD816D','#DCA389','#EFC0A1','#F9DCC2'] }
};
export const esc = value => String(value).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const font = await readFile(new URL('../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2',import.meta.url));
const fonts = new Map();
export const rect = (x,y,w,h,fill,r=0,attr='') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${attr}/>`;
export const motion = (delay=0,kind='pop') => `class="anim ${kind}" style="--delay:${Math.round(delay)}ms"`;
export const group = (body,delay,kind) => `<g ${motion(delay,kind)}>${body}</g>`;
export function canvas(p) {
  const letters = new Set();
  function label(x,y,str,size=20,color=p.ink,attr='') {
    for (const ch of String(str)) letters.add(ch);
    return `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" ${attr}>${esc(str)}</text>`;
  }
  function heading(name,note='',width=1280) {
    return rect(32,35,10,10,p.q[3],1)+label(57,49,name,27)+label(width-32,46,note,15,p.muted,'text-anchor="end"');
  }
  async function finish(w,h,alt,body) {
    const chars = [...letters].sort().join('');
    if (!fonts.has(chars)) fonts.set(chars,(await subsetFont(font,chars,{targetFormat:'woff2'})).toString('base64'));
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(alt)}"><title>${esc(alt)}</title><style>
@font-face{font-family:JB;src:url(data:font/woff2;base64,${fonts.get(chars)}) format('woff2')}text{font-family:JB,monospace}
@media(prefers-reduced-motion:no-preference){
.anim{animation:pop 12s ease-out infinite;animation-delay:var(--delay);animation-fill-mode:backwards;transform-box:fill-box;transform-origin:center}
.flip{animation-name:flip}.drop{animation-name:drop}.line{animation-name:line;transform-origin:top}.lit{animation-name:light}.shine{animation-name:shine}
@keyframes pop{0%,100%{opacity:0;transform:scale(.68)}4%,78%{opacity:1;transform:scale(1)}87%{opacity:0;transform:scale(.86)}}
@keyframes flip{0%,100%{opacity:0;transform:scaleX(.08)}5%,78%{opacity:1;transform:scaleX(1)}88%{opacity:0}}
@keyframes drop{0%,100%{opacity:0;transform:translateY(-12px)}4%,78%{opacity:1;transform:none}88%{opacity:0}}
@keyframes line{0%,100%{transform:scaleY(0)}14%,80%{transform:scaleY(1)}90%{transform:scaleY(0)}}
@keyframes light{0%,100%{opacity:0}4%,79%{opacity:1}89%{opacity:0}}
@keyframes shine{0%,12%,30%,100%{opacity:0}20%{opacity:.58}}
}</style>${rect(1,1,w-2,h-2,p.bg,16,`stroke="${p.border}" stroke-width="2"`)}${body}</svg>\n`;
  }
  return {label,heading,finish};
}
export function logo(name,x,y,size,color) {
  const key = name.toLowerCase().replace(/[^a-z0-9]/g,'');
  const icon = key === 'nodejs' ? icons.siNodedotjs : icons['si'+key[0].toUpperCase()+key.slice(1)];
  const fallback = {java:'M5 12h12v3a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z M17 13h2a2 2 0 0 1 0 4h-2 M9 9c-4-4 5-4 2-8 M14 9c-2-3 4-3 3-6',linkedin:'M3 9h4v12H3z M3 3h4v3H3z M11 21V9h4v2q6-6 6 3v7h-4v-7q0-4-2-1v8z',email:'M2 5h20v14H2z M2 5l10 8L22 5',instagram:'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M17 7h1'};
  const path = icon ? `<path d="${icon.path}" fill="${color}"/>` : `<path d="${fallback[key] || 'M8 4H3v16h5m8-16h5v16h-5M14 7l-4 10'}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round"/>`;
  return `<g transform="translate(${x} ${y}) scale(${size/24})">${path}</g>`;
}
// Each hexadecimal value is one row of a five-column glyph.
const alphabet = {
 A:'0e11111f111111',B:'1e11111e11111e',C:'0f10101010100f',D:'1e11111111111e',E:'1f10101e10101f',F:'1f10101e101010',G:'0f10101711110f',H:'1111111f111111',I:'1f04040404041f',J:'0101010111110e',K:'11121418141211',L:'1010101010101f',M:'111b1515111111',N:'11191915131311',O:'0e11111111110e',P:'1e11111e101010',Q:'0e11111115120d',R:'1e11111e141211',S:'0f10100e01011e',T:'1f040404040404',U:'1111111111110e',V:'11111111110a04',W:'1111111515150a',X:'11110a040a1111',Y:'11110a04040404',Z:'1f01020408101f',' ':'00000000000000'
};
export function pixelName(name,p) {
  const chars=[...name.toUpperCase()];
  if (!chars.length || chars.length>8 || chars.some(c=>!alphabet[c])) throw Error('Use one to eight A–Z letters for the pixel name.');
  const pitch=Math.min(21,Math.floor(824/(chars.length*6-1)));
  let body='';
  for(let x=0;x<chars.length*6-1;x++) for(let y=0;y<7;y++) {
    const row=parseInt(alphabet[chars[Math.floor(x/6)]].slice(y*2,y*2+2),16);
    const on=x%6<5 && (row & (16>>(x%6)));
    const px=405+x*pitch, py=125+y*pitch;
    const noise=Math.abs(Math.sin(x*41.7+y*3.8)*137)%1;
    body+=rect(px,py,pitch-3,pitch-3,p.q[noise>.92?2:noise>.68?1:0],2);
    if(on) body+=rect(px,py,pitch-3,pitch-3,p.q[4],2,motion(300+x*24,'lit'))+rect(px,py,pitch-3,pitch-3,p.q[2],2,'opacity="0" '+motion(300+x*24,'shine'));
  }
  return body;
}
export async function portrait(photo) {
  let image=sharp(fileURLToPath(new URL(photo.file,import.meta.url))).rotate();
  if(photo.crop) image=image.extract(photo.crop);
  const rgb=await image.resize(40,40,{fit:'cover',position:'attention'}).flatten({background:'#fff'}).toColourspace('srgb').raw().toBuffer();
  const shades=new Int8Array(1600), backdrop=new Uint8Array(1600), edges=[];
  for(let i=0;i<shades.length;i++) {
    const [r,g,b]=rgb.subarray(i*3,i*3+3);
    const light=.2126*r+.7152*g+.0722*b;
    shades[i]=[42,75,108,143,174,207].filter(cut=>light>=cut).length;
    backdrop[i]=light>135 && Math.max(r,g,b)-Math.min(r,g,b)<18;
    if(i<40 || i%40===0 || i%40===39) edges.push(i);
  }
  // Only clear neutral areas connected to the backdrop; keep facial highlights.
  for(const i of edges) {
    if(!backdrop[i] || shades[i]===-1) continue;
    shades[i]=-1;
    if(i%40) edges.push(i-1);
    if(i%40<39) edges.push(i+1);
    if(i>=40) edges.push(i-40);
    if(i<1560) edges.push(i+40);
  }
  return shades;
}
