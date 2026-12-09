import os
NPM=os.environ.get('NPM_DIR','/tmp/npmpkgs')
M={'react@18.3.1/umd/react.production.min.js':NPM+'/node_modules/react/umd/react.production.min.js',
'react-dom@18.3.1/umd/react-dom.production.min.js':NPM+'/node_modules/react-dom/umd/react-dom.production.min.js',
'@babel/standalone@7.29.0/babel.min.js':NPM+'/node_modules/@babel/standalone/babel.min.js'}
def handler(r):
    u=r.request.url
    if u.startswith('http://localhost:8765'): return r.continue_()
    for k,v in M.items():
        if k in u: return r.fulfill(path=v, content_type='application/javascript')
    return r.abort()
