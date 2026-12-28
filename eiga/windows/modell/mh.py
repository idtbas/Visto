"""MakeHuman-Grundnetz (Daten CC0) lesen: Punkte, Flaechen, UV, Ziele, Skelett, Gewichte."""
import numpy as np, json, os, re
M='/tmp/claude-0/s/361816611995/scratchpad/pro/mh/makehuman/makehuman/data/'
def netz():
    V=[];U=[];F=[];FU=[];G=[];g=''
    for z in open(M+'3dobjs/base.obj'):
        q=z.split()
        if not q:continue
        if q[0]=='v':V.append([float(x) for x in q[1:4]])
        elif q[0]=='vt':U.append([float(x) for x in q[1:3]])
        elif q[0]=='g':g=q[1]
        elif q[0]=='f':
            a=[x.split('/') for x in q[1:]];F.append([int(x[0])-1 for x in a]);FU.append([int(x[1])-1 if len(x)>1 and x[1] else 0 for x in a]);G.append(g)
    return np.array(V)*.1,np.array(U),F,FU,np.array(G)
def ziel(name):
    I=[];D=[]
    for z in open(M+'targets/'+name+'.target'):
        q=z.split()
        if len(q)==4 and not z.startswith('#'):I.append(int(q[0]));D.append([float(x)*.1 for x in q[1:]])
    return np.array(I,int),np.array(D).reshape(-1,3)
def forme(V,L):
    V=V.copy()
    for n,k in L:
        I,D=ziel(n);np.add.at(V,I,D*k)
    return V
def skelett():
    return json.load(open(M+'rigs/default.mhskel')),json.load(open(M+'rigs/default_weights.mhw'))
