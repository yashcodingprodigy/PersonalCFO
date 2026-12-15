import openpyxl, json
fn='NeoDreams-Financial-Model-v3.xlsx'
wb=openpyxl.load_workbook(fn,data_only=True); mp=json.load(open(fn+'.map.json'))
K=wb['KPIs']; P=wb['Projection']; M=wb['Monthly']; F=wb['Funding']; U=wb['Unit economics']
KR=mp['KR']; pr=mp['prow']; R=mp['R']
def krow(k): return [K[f'{c}{KR[k]}'].value for c in 'CDEFG']
def prow(l): return [P[f'{c}{pr[l]}'].value for c in 'CDEFG']
d={'kpi':{k:krow(k) for k in KR},
   'proj':{l:prow(l) for l in pr},
   'cash':[M.cell(R['cash'],3+m).value for m in range(1,61)],
   'scen':json.load(open('scen_capture.json')),
   'ue':[[U.cell(r,c).value for c in range(2,11)] for r in range(4,17)],
   'uses':[[F[f'B{r}'].value,F[f'C{r}'].value] for r in range(mp['FX']['uses'][0],mp['FX']['uses'][1]+1)],
}
json.dump(d,open('/sessions/blissful-gifted-volta/mnt/outputs/deck/data.json','w'),default=str)
print(d['uses']); print({k:[round(x,2) if isinstance(x,float) else x for x in v] for k,v in d['kpi'].items() if k in ('arr','users','eb','gm','bm')})
