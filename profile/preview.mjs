import http from 'node:http';
import { readFile } from 'node:fs/promises';

const root = new URL('../',import.meta.url);
const server = http.createServer(async (req,res)=>{
  try {
    const path = new URL(req.url,'http://localhost').pathname;
    if (/^\/profile\/cards\/[a-z0-9-]+\.svg$/.test(path)) {
      const svg=await readFile(new URL('.'+path,root));
      res.writeHead(200,{'Content-Type':'image/svg+xml','Cache-Control':'no-cache'});
      return res.end(svg);
    }
    if(path!=='/') { res.writeHead(404); return res.end(); }
    const readme=await readFile(new URL('README.md',root),'utf8');
    const panel = theme => '<section class="'+theme+'" id="'+theme+'"><div><h2>'+theme+' mode</h2>'+
      readme.replace(/<source[^>]*>/g,'').replaceAll('-light.svg','-'+theme+'.svg')+'</div></section>';
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
    res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Profile README preview</title><style>
*{box-sizing:border-box}body{margin:0;font:16px system-ui;background:#fff;color:#1f2328}nav{padding:16px max(20px,calc((100vw - 896px)/2));display:flex;gap:20px;align-items:center;background:#f6f8fa}a{color:inherit}nav strong{margin-right:auto}section{padding:32px 16px}.dark{background:#0d1117;color:#f0f6fc}section>div{max-width:960px;margin:auto;border:1px solid #8885;padding:32px;border-radius:8px}h2{font:600 15px system-ui;text-transform:capitalize;margin:0 0 24px}p{margin:0 0 12px;line-height:0}img{height:auto;vertical-align:top}p:last-child{margin:0}@media(max-width:650px){section{padding:16px 4px}section>div{padding:8px}nav{padding:12px}}
</style><nav><strong>README preview</strong><a href="#light">Light</a><a href="#dark">Dark</a></nav>${panel('light')}${panel('dark')}</html>`);
  } catch(error) { res.writeHead(error.code==='ENOENT'?404:500); res.end('Preview unavailable'); }
});
server.listen(Number(process.env.PORT || 4173),'127.0.0.1',()=>console.log('Preview at http://127.0.0.1:'+server.address().port+'/'));
