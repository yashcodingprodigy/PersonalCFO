import subprocess, re, sys, openpyxl, json
RC='/sessions/blissful-gifted-volta/mnt/.claude/skills/xlsx/scripts/recalc.py'
def run(pre, cap, seed, sm, spre, scen=2, fn='s.xlsx'):
    t=open('build_v3.py').read()
    t=re.sub(r"PRE_AMT, PRE_CAP, SEED_AMT, SEED_M, SEED_PRE = [^\n]+", f"PRE_AMT, PRE_CAP, SEED_AMT, SEED_M, SEED_PRE = {pre}, {cap}, {seed}, {sm}, {spre}", t)
    open('build_v3.py','w').write(t)
    subprocess.run(['python3','build_v3.py',fn,str(scen)],check=True,capture_output=True)
    subprocess.run(['python3',RC,fn,'120'],check=True,capture_output=True)
    wb=openpyxl.load_workbook(fn,data_only=True); mp=json.load(open(fn+'.map.json')); F=wb['Funding']; M=wb['Monthly']; R=mp['R']
    fx=lambda k: F[mp['FX'][k].split('!')[1].replace('$','')].value
    cash=[M.cell(R['cash'],3+m).value for m in range(1,61)]
    users=[M.cell(R['users'],3+m).value for m in range(1,61)]
    rev=[M.cell(R['rev'],3+m).value for m in range(1,61)]
    print(f"pre {pre/1e7} seed {seed/1e7}@m{sm} pre-money {spre/1e7}: prelow {fx('prelow')/1e5:.1f}L floor {fx('floor')/1e5:.1f}L delaycut {fx('delaycut')/1e5:.1f}L | minpost {min(cash[sm-1:])/1e5:.1f}L @m{cash.index(min(cash[sm-1:]))+1} end {cash[-1]/1e5:.1f}L | cfp {fx('cfplbl')} be {fx('belbl')} peak {fx('peak')/1e5:.1f}L cum {fx('cumloss')/1e7:.2f}Cr | users@seed {users[sm-1]:.0f} ARR@seed {rev[sm-1]*12/1e5:.1f}L | found {fx('found'):.3f} markup {fx('markup'):.2f}")
if __name__=='__main__':
    a=[float(x) for x in sys.argv[1:6]]; run(int(a[0]),int(a[1]),int(a[2]),int(a[3]),int(a[4]), int(sys.argv[6]) if len(sys.argv)>6 else 2)
