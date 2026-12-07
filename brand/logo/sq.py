import math
def _params(r, s, budget):
    p=(1+s)*r
    maxs=budget/r-1; s=min(s,maxs); p=min(p,budget)
    arc=90*(1-s)
    arcLen=math.sin(math.radians(arc/2))*r*math.sqrt(2)
    alpha=(90-arc)/2
    p34=r*math.tan(math.radians(alpha/2))
    beta=45*s
    c=p34*math.cos(math.radians(beta)); d=c*math.tan(math.radians(beta))
    b=(p-arcLen-c-d)/3; a=2*b
    return dict(a=a,b=b,c=c,d=d,p=p,L=arcLen,r=r)
def f(v): 
    s=f'{v:.3f}'.rstrip('0').rstrip('.'); return '0' if s in ('-0','') else s
def smooth_rect(x,y,w,h,r,s=0.6):
    """Continuous-curvature ('squircle') rounded rectangle, same maths as Figma corner smoothing."""
    P=_params(r,s,min(w,h)/2); a,b,c,d,p,L=P['a'],P['b'],P['c'],P['d'],P['p'],P['L']
    R=f(r)
    q=[f'M{f(x+w-p)} {f(y)}',
       f'c{f(a)} 0 {f(a+b)} 0 {f(a+b+c)} {f(d)}', f'a{R} {R} 0 0 1 {f(L)} {f(L)}', f'c{f(d)} {f(c)} {f(d)} {f(b+c)} {f(d)} {f(a+b+c)}',
       f'L{f(x+w)} {f(y+h-p)}',
       f'c0 {f(a)} 0 {f(a+b)} {f(-d)} {f(a+b+c)}', f'a{R} {R} 0 0 1 {f(-L)} {f(L)}', f'c{f(-c)} {f(d)} {f(-(b+c))} {f(d)} {f(-(a+b+c))} {f(d)}',
       f'L{f(x+p)} {f(y+h)}',
       f'c{f(-a)} 0 {f(-(a+b))} 0 {f(-(a+b+c))} {f(-d)}', f'a{R} {R} 0 0 1 {f(-L)} {f(-L)}', f'c{f(-d)} {f(-c)} {f(-d)} {f(-(b+c))} {f(-d)} {f(-(a+b+c))}',
       f'L{f(x)} {f(y+p)}',
       f'c0 {f(-a)} 0 {f(-(a+b))} {f(d)} {f(-(a+b+c))}', f'a{R} {R} 0 0 1 {f(L)} {f(-L)}', f'c{f(c)} {f(-d)} {f(b+c)} {f(-d)} {f(a+b+c)} {f(-d)}','Z']
    return ''.join(q)
