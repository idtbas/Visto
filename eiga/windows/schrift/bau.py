import sys
from fontTools.ttLib import TTFont
N=['dela-400','shippori-500','shippori-800','zen-500','zen-700']
import os
d=os.path.dirname(os.path.abspath(__file__))
for i,n in enumerate(N,1):
    if os.path.exists(f'{d}/{n}.woff2'): continue
    f=TTFont(f'{d}/roh/f{i}.ttf'); print(n,f['name'].getDebugName(13),'|',f['name'].getDebugName(0),len(f.getGlyphOrder()))
    f.flavor='woff2'; f.save(f'{d}/{n}.woff2')
