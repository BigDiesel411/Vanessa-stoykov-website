import sys,json
from playwright.sync_api import sync_playwright
sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from route import handler
pages=sys.argv[1:]
JS=r"""
() => {
  const KEEP=new Set(['H1','H2','H3','H4','H5','H6','P','UL','OL','LI','A','BLOCKQUOTE','STRONG','B','EM','I','SECTION','HEADER','FOOTER','NAV','MAIN','ARTICLE','FIGURE','FIGCAPTION','TABLE','THEAD','TBODY','TR','TH','TD','DL','DT','DD','BR','SPAN','DIV','DETAILS','SUMMARY','CITE','SMALL']);
  const DROP=new Set(['SCRIPT','STYLE','NOSCRIPT','SVG','IFRAME','VIDEO','AUDIO','IMG','PICTURE','FORM','INPUT','BUTTON','SELECT','TEXTAREA','LINK','META','TEMPLATE','CANVAS','HELMET','X-DC','DC-IMPORT','LABEL']);
  function clean(n){
    if(n.nodeType===3){ return document.createTextNode(n.textContent.replace(/\s+/g,' ')); }
    if(n.nodeType!==1) return null;
    const t=n.tagName.toUpperCase();
    if(DROP.has(t)) return null;
    if(n.hasAttribute('data-ww-campaign')||n.hasAttribute('data-ww-campaign-line')) return null;
    const cs=getComputedStyle(n); if(cs.display==='none'||cs.visibility==='hidden'||n.getAttribute('aria-hidden')==='true') return null;
    const kids=[...n.childNodes].map(clean).filter(Boolean);
    if(!KEEP.has(t)){ const f=document.createDocumentFragment(); kids.forEach(k=>f.appendChild(k)); return f; }
    let tag=t.toLowerCase(); if(tag==='span'||tag==='div'){ if(!kids.length) return null; if(tag==='span'){const f=document.createDocumentFragment(); kids.forEach(k=>f.appendChild(k)); return f;} }
    const e=document.createElement(tag);
    if(tag==='a'){ const h=n.getAttribute('href'); if(h) e.setAttribute('href',h); }
    kids.forEach(k=>e.appendChild(k));
    if(!e.textContent.trim() && tag!=='br') return null;
    return e;
  }
  const roots=[document.getElementById('dc-root')].filter(Boolean);
  const out=document.createElement('div'); roots.forEach(r=>{const c=clean(r); if(c) out.appendChild(c);});
  // collapse div soup: unwrap divs that only contain one element child and no text
  let changed=true; while(changed){changed=false; out.querySelectorAll('div').forEach(d=>{ if([...d.childNodes].every(c=>c.nodeType===1||!c.textContent.trim())){ d.replaceWith(...d.childNodes); changed=true; } }); }
  return {html: out.innerHTML.replace(/>\s+</g,'><').replace(/\s{2,}/g,' '), text: out.textContent.replace(/\s+/g,' ').trim().length, h1: out.querySelectorAll('h1').length};
}
"""
res={}
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1280,'height':900})
    pg.route('**/*', handler)
    for path in pages:
        pg.goto('http://localhost:8765/'+path, wait_until='load'); pg.wait_for_selector('#dc-root',timeout=15000); pg.wait_for_timeout(1500)
        res[path]=pg.evaluate(JS)
    b.close()
json.dump(res,open(__import__('os').environ.get('PRERENDER_OUT','/tmp/prerender.json'),'w'))
for k,v in res.items(): print(k, len(v['html'])//1024,'KB html', v['text'],'chars', 'h1',v['h1'])
