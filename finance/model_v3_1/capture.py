import openpyxl, json, subprocess
RC='/sessions/blissful-gifted-volta/mnt/.claude/skills/xlsx/scripts/recalc.py'
out={}
for s in (1,2,3):
    fn=f'cap_{s}.xlsx'
    subprocess.run(['python3','build_v3.py',fn,str(s)],check=True,capture_output=True)
    subprocess.run(['python3',RC,fn,'120'],check=True,capture_output=True)
    mp=json.load(open(fn+'.map.json'))
    wb=openpyxl.load_workbook(fn,data_only=True)
    P=wb['Projection']; F=wb['Funding']; K=wb['KPIs']; M=wb['Monthly']; U=wb['Unit economics']
    pr=mp['prow']; R=mp['R']; FX=mp['FX']; KR=mp['KR']
    def fx(k):
        ref=FX[k].split('!')[1].replace('$',''); return F[ref].value
    cash=[M.cell(R['cash'],3+m).value for m in range(1,61)]
    seedm=int(wb['Inputs'][mp['A']['seed_month'].split('!')[1].replace('$','')].value)
    d={
     'users5':P[f"G{pr['Total paying users']}"].value,
     'arr5':K[f"G{KR['arr']}"].value,
     **{f'rev{j+1}':P[f"{'CDEFG'[j]}{pr['Recognised revenue']}"].value for j in range(5)},
     'eb5':P[f"G{pr['EBITDA']}"].value,
     'cum':fx('cumloss')/1e5,
     'lowpre':fx('prelow')/1e5,
     'lowpost':min(cash[seedm-1:])/1e5,
     'cash5':cash[-1]/1e5,
     'cfp':fx('cfplbl') if fx('cfplbl')!='-' else 'not by Mar 2032',
     'ebp':fx('belbl') if fx('belbl')!='-' else 'not by Mar 2032',
     'acq45':P[f"E{pr['Acquisition (consumer + enterprise)']}"].value+P[f"F{pr['Acquisition (consumer + enterprise)']}"].value+P[f"G{pr['Acquisition (consumer + enterprise)']}"].value,
     'ltvcac':K[f"D{KR['lc']}"].value,
    }
    # pre-seed multiple at 6x ARR 2032 using cap table F share
    CT=mp['CT']; cs=wb['Cap table'][f"F{CT['cs']}"].value
    d['pmult']=d['arr5']*1e5*6*cs/float(wb['Inputs'][mp['A']['pre_amt'].split('!')[1].replace('$','')].value)
    out[str(s)]=d
    print(s,{k:(round(v,1) if isinstance(v,float) else v) for k,v in d.items()})
json.dump(out,open('scen_capture.json','w'),indent=1)
