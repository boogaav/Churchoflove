#!/usr/bin/env python3
"""compare.py BEFORE AFTER: metrics table, image change and clipped-highlight share per view."""
import json,sys,os
from PIL import Image,ImageChops,ImageStat
a,b=sys.argv[1:3];A,B=(json.load(open(os.path.join(d,'metrics.json')))['views'] for d in (a,b))
print('| view | GL calls | GL triangles | mean diff | clipped white % | near black % |\n|---|---|---|---|---|---|')
def tone(im):
    h=im.convert('L').histogram();n=sum(h);w=sum(1 for p in im.resize((160,290)).getdata() if min(p)>=252)/(160*290)
    return 100*w,100*sum(h[:10])/n
for d in A:
    for v,m in A[d].items():
        if not isinstance(m,dict) or 'calls' not in m or v not in B.get(d,{}):continue
        n=B[d][v];p=[Image.open(f'{x}/{d}-{v}.png').convert('RGB') for x in (a,b)]
        df=sum(ImageStat.Stat(ImageChops.difference(*p)).mean)/3;t=[tone(i) for i in p];g=lambda k:(m[k],n[k])
        c,r=g('glCalls'),g('glTriangles')
        print(f"| {d} {v} | {c[0]}→{c[1]} | {r[0]/1e3:.0f}k→{r[1]/1e3:.0f}k ({100*(r[1]/r[0]-1):+.0f}%) | {df:.1f} | {t[0][0]:.1f}→{t[1][0]:.1f} | {t[0][1]:.1f}→{t[1][1]:.1f} |")
    print(d,'errors:',B[d]['errors'],B[d]['realism']['log'] if B[d].get('realism') else '')
