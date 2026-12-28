import sys;sys.path.insert(0,'/tmp/claude-0/s/361816611995/scratchpad/pro/modell')
from schau import *
D=np.load('/tmp/claude-0/s/361816611995/scratchpad/pro/modell/zw/t1.npz');bild('/tmp/claude-0/s1.png',[(D['A'],D['T'],(.8,.8,.8))],mitte=(0,1.2,0),gr=.75,blicke=((0,0),(35,0),(180,0)))
