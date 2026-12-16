# Builds v3.1 -> v3.2 one change at a time (STEP 0..4) and records the headline numbers -> bridge.json
import subprocess, json, os, openpyxl
RC='/sessions/blissful-gifted-volta/mnt/.claude/skills/xlsx/scripts/recalc.py'
LAB={0:'v3.1 (14 Dec)',1:'+ Plan gets 5 voice replies',2:'+ smaller scratch-card perks',3:'+ Pro share 15% → 17%',4:'+ enterprise seat ₹1,540 (= v3.2)'}
out=[]
for st in range(5):
    fn=f'step{st}.xlsx'
    subprocess.run(['python3','build_v3.py',fn,'2'],check=True,capture_output=True,env={**os.environ,'STEP':str(st)})
    subprocess.run(['python3',RC,fn,'120'],check=True,capture_output=True)
    wb=openpyxl.load_workbook(fn,data_only=True); mp=json.load(open(fn+'.map.json'))
    K=wb['KPIs']; F=wb['Funding']; I=wb['Inputs']; KR=mp['KR']
    fx=lambda k: F[mp['FX'][k].split('!')[1].replace('$','')].value
    kr=lambda k: [K[f'{c}{KR[k]}'].value for c in 'CDEFG']
    # running cost per Plan / Pro member from the Inputs plan table (col F)
    run={}
    for row in I.iter_rows(min_row=1,max_row=80):
        b=row[1].value
        if isinstance(b,str) and b.startswith('Plan (5'): run['plan']=row[5].value
        if b=='Pro (voice)': run['pro']=row[5].value
    d={'step':st,'label':LAB[st],'users5':kr('users')[4],'arr5':kr('arr')[4],'rev1':kr('rev')[0],'rev2':kr('rev')[1],'rev5':kr('rev')[4],
       'eb5':kr('eb')[4],'gm2':kr('gm')[1],'gm5':kr('gm')[4],'lc2':kr('lc')[1],'pb2':kr('pb')[1],
       'peak':fx('peak'),'prelow':fx('prelow'),'delaycut':fx('delaycut'),'cumloss':fx('cumloss'),'cfp':fx('cfplbl'),'be':fx('belbl'),
       'run_plan':run.get('plan'),'run_pro':run.get('pro'),'pm5':wb['Returns'][f"D{mp['RT']['pm5']}"].value}
    out.append(d); print({k:(round(v,3) if isinstance(v,float) else v) for k,v in d.items()})
json.dump(out,open('bridge.json','w'),indent=1,default=str)
