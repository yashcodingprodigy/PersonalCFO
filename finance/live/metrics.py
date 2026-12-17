import openpyxl, json, sys
fn=sys.argv[1]; out=sys.argv[2]
wb=openpyxl.load_workbook(fn,data_only=True); mp=json.load(open(fn+'.map.json'))
K=wb['KPIs']; F=wb['Funding']; CT=wb['Cap table']; RT=wb['Returns']
KR=mp['KR']; FX=mp['FX']
def fx(k): return F[FX[k].split('!')[1].replace('$','')].value
def kr(k): return [K[f'{c}{KR[k]}'].value for c in 'CDEFG']
b={'users':kr('users'),'arr':kr('arr'),'rev':kr('rev'),'eb':kr('eb'),'gm':kr('gm'),'cash':kr('cash'),'hc':kr('hc'),'cac':kr('cac'),'lc':kr('lc'),'pb':kr('pb'),'bm':kr('bm'),'arpu':kr('arpu'),
 'pre':fx('pre'),'seed':fx('seed'),'peak':fx('peak'),'prelow':fx('prelow'),'low':fx('low'),'cumloss':fx('cumloss'),'cfplbl':fx('cfplbl'),'belbl':fx('belbl'),'delaycut':fx('delaycut'),
 'found':fx('found'),'maxsh':fx('maxsh'),'markup':fx('markup'),'pm5':RT[f"D{mp['RT']['pm5']}"].value,'pm8':RT[f"D{mp['RT']['pm8']}"].value}
json.dump(b,open(out,'w'),default=str,indent=0); print({k:(round(v,2) if isinstance(v,float) else v) for k,v in b.items() if not isinstance(v,list)})
