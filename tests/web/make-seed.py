# Builds tests/web/seed.js (the stand-in database for the browser test) from seed/demo plus three test people.
import json,os
here=os.path.dirname(os.path.abspath(__file__));d=os.path.join(here,'..','..','seed','demo')
Z='00000000-0000-0000-0000-000000000000'
A,E,V='u-admin','u-ed','u-view'
# Heritage Healthcare is a normal client website (no shared demo any more)
def heritage(f):
    data=json.load(open(os.path.join(d,f)));i=f[:-5]
    if i=='a_audit': i='a_heritage';data['id']=i
    return {'col':'ws','id':i,'site':'p_heritage','okey':Z,'owner':A,'data':data}
docs=[heritage(f) for f in sorted(os.listdir(d))]
docs+=[{'col':'ws','id':'p_hub','site':'p_hub','owner':A,'okey':Z,'data':{'id':'p_hub','name':'Sheepdog Marketing Hub','domain':'sheepdog-marketing-hub.vercel.app','created':'2026-12-01'}},
 {'col':'ws','id':'p_cli','site':'p_cli','owner':A,'okey':Z,'data':{'id':'p_cli','name':'Client Bakery','domain':'clientbakery.co.uk','created':'2026-12-01'}},
 {'col':'ws','id':'k_c1','site':'p_cli','owner':A,'okey':Z,'data':{'id':'k_c1','pid':'p_cli','kw':'bakery darlington','hist':[]}},
 {'col':'priv','id':'s_plan','owner':A,'okey':A,'data':{'id':'s_plan','plan':'enterprise','extra':0,'main':'p_hub'}}]
users=[{'id':A,'email':'admin@test.local','full_name':'Admin Person','role':'admin','perms':{},'all_sites':True,'status':'active'},
 {'id':E,'email':'editor@test.local','full_name':'Eddie Editor','role':'editor','perms':{},'all_sites':False,'status':'active'},
 {'id':V,'email':'viewer@test.local','full_name':'Val Viewer','role':'viewer','perms':{},'all_sites':False,'status':'active'}]
open(os.path.join(here,'seed.js'),'w').write('window.__SBSEED='+json.dumps({'docs':docs,'users':users,'access':{E:['p_cli'],V:['p_cli']},'session':None})+';')
