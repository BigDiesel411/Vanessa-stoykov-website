import json,re,sys,datetime
d=json.load(open(__import__('os').environ.get('PRERENDER_OUT','/tmp/prerender.json')))
HEAD='<style>html.dc-js #dc-prerender{display:none}</style><script>document.documentElement.classList.add("dc-js");document.addEventListener("DOMContentLoaded",function(){var p=document.getElementById("dc-prerender");if(p)p.remove();});</script>'
for f,v in d.items():
    if v['text']<300: print('SKIP thin',f); continue
    s=open(f,encoding='utf-8').read()
    s=re.sub(r'<style>html\.dc-js #dc-prerender.*?</script>','',s,flags=re.S)
    s=re.sub(r'<div id="dc-prerender">.*?</div><!-- /dc-prerender -->\n?','',s,flags=re.S)
    s=s.replace('<meta name="viewport" content="width=device-width, initial-scale=1">','<meta name="viewport" content="width=device-width, initial-scale=1">\n'+HEAD,1)
    assert HEAD in s, f
    block='<div id="dc-prerender">'+v['html']+'</div><!-- /dc-prerender -->\n'
    assert s.count('<x-dc>')==1, f
    s=s.replace('<x-dc>',block+'<x-dc>',1)
    open(f,'w',encoding='utf-8').write(s); print('ok',f)
