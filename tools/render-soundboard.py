"""Render the original Council soundboard. Python 3, numpy, scipy and ffmpeg."""
import numpy as np
from scipy import signal as s, ndimage as ndi
from scipy.io import wavfile
import sys, subprocess, re
from pathlib import Path

fs = 44100
out=Path('live/sfx')
out.mkdir(parents=True,exist_ok=True)
pi=np.pi
sine=np.sin
exp=np.exp
clip=lambda x: np.clip(x,0,1)
clock=lambda sec: np.arange(int(fs*sec))/fs
rms=lambda x: np.sqrt(np.mean(x*x))
unit=lambda x:x/(rms(x)+1e-10)
db=lambda x:10**(x/20)
def filt(x,lo,hi,n=2):
    return s.sosfilt(s.butter(n,[lo,hi],fs=fs,btype='bandpass',output='sos'),x,axis=0)
def noise(t,lo,hi):
    return unit(filt(rng.normal(size=len(t)),lo,hi))
def phase(f):
    return np.cumsum(f)*2*pi/fs
def env(t,a,d):
    return (1-exp(-t/a))*exp(-t/d)
def add(at,x,v=1,p=0):
    i=int(at*fs)
    n=min(len(mix)-i,len(x))
    if n<=0:return
    x=x[:n]*v
    p=np.asarray(p)
    if p.ndim:p=p[:n]
    mix[i:i+n,0]+=x*np.sqrt(1-p)
    mix[i:i+n,1]+=x*np.sqrt(1+p)
def turbulent(t,rate):
    return np.clip(1+noise(t,rate*.2,rate)*.34,.22,2)
def boom(at,vol=1,p=0):
    # Layered pressure front, tearing midrange, secondary ground reflections.
    t=clock(3.75)
    sub=phase(39+35*exp(-t*4)+111*exp(-t*47))
    wave=np.tanh(1.85*(sine(sub)+.37*sine(2*sub+.2)+.28*noise(t,45,130)))
    add(at,wave*env(t,.003,.51),vol*.76,p*.2)
    for lo,hi,g,a,d in [(50,163,.8,.006,.79),(130,365,.73,.002,.48),(285,800,.56,.003,.37),(750,2300,.55,.001,.19),(2300,8700,.42,.00035,.073)]:
        y=noise(t,lo,hi)*turbulent(t,27)*env(t,a,d)
        add(at,np.tanh(y*1.8),vol*g,p)
    t=clock(1.65)
    for delay,pan,gain in [(0,.03,.95),(.024,-.44,.76),(.072,.46,.62),(.122,-.2,.41),(.206,.38,.36),(.38,-.49,.3),(.66,.73,.2)]:
        a=noise(t,73,480)+noise(t,520,5100)*.55*exp(-t*8)
        add(at+delay,np.tanh(1.5*a)*env(t,.0005,.18),gain*vol,pan)
    for pan in (-.8,.8):
        t=clock(4.2)
        roll=noise(t,64,255)+.63*noise(t,212,730)+.25*noise(t,870,3200)
        add(at+.07,np.tanh(roll*turbulent(t,12))*env(t,.08,1.12),.62*vol,pan)
def scatter(at,vol=1,count=145):
    # Irregular impacts with resonating fragments and small late reflections.
    for j in range(count):
        u=rng.power(.73)
        t=clock(.23)
        f=rng.uniform(190,2450)
        v=vol*rng.uniform(.025,.43)*exp(-u*2.2)
        pulse=noise(t,f*.52,min(13500,5*f))*exp(-t*145)
        ring=sum(sine(t*2*pi*f*h)*exp(-t*rng.uniform(22,70)) for h in (1,1.45,2.77))
        add(at+u*3.15,(.43*ring+pulse)*(1-exp(-t*8200)),v,rng.uniform(-.95,.95))
def sweep(at,length,start,end,vol=1,pan=1):
    t=clock(length)
    u=t/length
    x=np.zeros_like(t)
    for i,f in enumerate(np.geomspace(start,end,18)):
        x+=noise(t,max(30,f*.45),min(15000,f*2.5))*exp(-((u-i/17)*12)**2)
    add(at,x*np.sin(pi*u)**1.6,vol,pan*(2*u-1))
def horn(at,freq,length,v,p=0,attack=.07):
    t=clock(length+.34)
    for k in range(4):
        pitch=freq*(1+rng.uniform(-.012,.012)+.003*sine(2*pi*t*4+k)-.067*exp(-t*31))
        ph=phase(pitch)+rng.uniform(0,6)
        y=sine(ph)+.6*sine(2*ph)+.5*sine(3*ph+.32)+.38*sine(4*ph+.5)
        y+=.17*sine(6*ph)+.14*sine(7*ph+.54)+.09*sine(8*ph+.94)
        tone=np.tanh(y*1.28)+.035*noise(t,130,1720)
        add(at+.006*k,tone*clip(t/attack)**.72*exp(-t/(1.65*length))*exp(-np.maximum(t-length,0)*15),v*.54,np.clip(p+.16*(k-1.5),-.9,.9))
def pound(at,hz,v,p=0):
    t=clock(1.6)
    ph=phase(hz*(1+.82*exp(-t*48)+.115*exp(-t*4)))
    body=(sine(ph)+.58*sine(ph*1.59)+.42*sine(ph*2.14)+.22*sine(ph*2.93))*env(t,.002,.32)
    skin=noise(t,75,320)*env(t,.003,.16)+.38*noise(t,1000,3900)*env(t,.00035,.036)
    add(at,np.tanh((body+skin)*1.55)*exp(-t*.85),v,p)
def drum(at,v,high=False):
    for k in range(5):
        pound(at+rng.uniform(0,.032),rng.uniform(84,144) if high else rng.uniform(46,82),v*.54,rng.uniform(-.83,.83))
    t=clock(.42)
    add(at,noise(t,1350,7200)*env(t,.001,.06),v*(.57 if high else .21))
def impact():
    sweep(0,.56,205,4900,.62,.94)
    sweep(.085,.42,3100,270,.56,-1)
    t=clock(.56)
    add(0,np.tanh(1.35*noise(t,80,300))*clip(t/.4)**1.6*clip((.49-t)/.07),.49)
    boom(.505,1.12)
    scatter(.61,.93)
    boom(1.07,.66,.14)
    t=clock(3.6)
    add(1.08,np.tanh(noise(t,58,310)*1.9)*turbulent(t,7)*env(t,.15,1.15),.42)
    for at,p in [(1.32,-.58),(1.64,.74),(2.3,-.55),(2.65,.73)]:
        add(at,noise(t,88,650)*env(t,.005,.24),.31*exp(1.1-at),p)
def gavel():
    for i,(at,v) in enumerate([(.024,.78),(.33,.66),(.99,1.33)]):
        t=clock(.92)
        for off,k in [(0,1),(.015,.58),(.047,.21)]:
            f=1+rng.uniform(-.035,.035)
            wood=sum(amp*sine(2*pi*t*hz*f)*exp(-t/dec) for hz,amp,dec in [
                (127,.97,.105),(235,.93,.075),(365,1,.081),(570,.63,.067),(975,.53,.048),(2190,.41,.032)])
            crack=noise(t,920,9400)*exp(-t/.014)+1.15*noise(t,195,3700)*exp(-t/.04)
            add(at+off,np.tanh((wood+crack)*1.75)*(1-exp(-t*7500)),v*k)
        pound(at+.01,61,v*.63)
        add(at+.015,noise(t,65,240)*env(t,.005,.2),v*.48)
        for pan in (-.73,.73):
            add(at+rng.uniform(.067,.092),noise(t,340,3200)*env(t,.009,.106),v*.18,pan)
def duel():
    events=[(0,1,0),(.35,.65,1),(.53,.58,1),(.71,1,0),(1.06,.75,1),(1.24,.66,0),
           (1.58,1,0),(1.95,.65,1),(2.05,.64,1),(2.15,.8,1),(2.25,.87,1),(2.62,1.27,0)]
    for at,v,h in events:drum(at+.025,v,h)
    horn(.03,73.42,.49,.37,-.42)
    horn(.72,110,.45,.31,.5)
    horn(1.59,77.78,.42,.43,.1)
    for j in range(8):
        at=1.94+.081*j
        pound(at,152+j*5,.11+.04*j,(-1)**j*.47)
    t=clock(1.8)
    for pan in [-.71,.71]:add(2.62,noise(t,3470,12300)*env(t,.008,.24),.14,pan)
    horn(2.64,73.42,1.1,.68,-.24)
    horn(2.66,110,.94,.51,.37)
    drum(2.66,1.1);drum(2.68,.7,True)
    pound(2.68,46,1.25)
    horn(2.65,146.83,.96,.66)
def dispatch():
    sweep(0,.21,345,3600,.58)
    for at,f,d in [(.08,146.83,.21),(.336,196,.12),(.51,220,.32),(.92,293.66,.92)]:
        horn(at,f,d,.6,-.24,.037)
        horn(at+.013,f*1.5,d,.33,.4,.04)
        drum(at,.65,at<.8)
    horn(.92,73.42,.98,.57);horn(.94,185,.83,.32,.3)
    t=clock(2)
    for pan in [-.76,.76]:add(.93,noise(t,4370,12300)*env(t,.008,.32),.16,pan)
def override():
    for at in [.012,.527]:
        horn(at,116.54,.315,.79,-.3,.036);horn(at+.025,123.47,.32,.67,.3,.032)
        horn(at+.016,233.1,.278,.55,.02,.037)
        horn(at+.022,349.22,.344,.25,-.35,.04)
        t=clock(.421); ph=phase(233.1-24*exp(-t*19)-clip((t-.28)/.133)**2*23)
        add(at,np.tanh(1.4*(sine(ph)+.56*sine(2*ph)+.28*sine(3*ph)))*clip(t/.047)*clip((.408-t)/.081),.41)
        pound(at,60,.51)
    sweep(.61,.514,80,2320,.24)
    boom(1.12,.48)
    horn(1.115,58.27,1.48,1.25)
    horn(1.135,87.31,1.27,.95,.28)
    horn(1.155,116.54,1.32,.8,-.22)
    drum(1.12,.93)
    scatter(1.24,.19,32)
def warp():
    t=clock(1.57);u=t/1.57
    for i in range(12):
        f=rng.uniform(28,78)
        ph=phase(f*(1+u**2*9)*(1+.04*sine(2*pi*t*2+i)))
        y=sine(ph)*.72+sine(2*ph)*.38+sine(3*ph)*.24
        add(.012+i*.007,y*clip(u*3)*clip((.918-u)*16),.118,rng.uniform(-.8,.8))
    sweep(0,1.43,92,2800,.63,1)
    sweep(.65,.77,135,7200,.39,-1)
    for pan in (-.83,.83):
        add(.05,noise(t,72,480)*turbulent(t,22)*clip(2*u)*clip((.918-u)*16),.34,pan)
    t=clock(2.4)
    for i in range(9):
        ph=phase(48+rng.uniform(450,1540)*exp(-t*7))
        add(1.595+.003*i,np.tanh(sine(ph)*2.4)*env(t,.003,.41),.23,-.89+1.78*clip(t*3))
    sweep(1.55,.77,4200,82,.81)
    boom(1.64,.38)
    for pan in (-1,1):
        y=phase(55+150*exp(-t*1.45)+490*exp(-t*8))
        add(1.615,np.tanh(2.7*(sine(y)+.43*sine(y*1.48)+.27*sine(y*2.01)))*env(t,.03,.79),.74,pan)
    sweep(1.62,.96,1800,120,.57)
    sweep(1.81,1.74,1600,100,.24,-1)
def choir():
    # Stagger divisi and vowel resonances across four registers.
    for part,(a,b,pan) in enumerate([(73.42,73.42,-.17),(110,110,.26),(146.83,146.83,-.48),
                                   (196,185,.38),(293.66,293.66,.29),(392,369.99,-.38),(440,440,.1)]):
        for j in range(6):
            t=clock(3.66)
            f=a+(b-a)*clip((t-1.2-rng.uniform(-.064,.064))/.144)
            drift=.0045*sine(2*pi*t*rng.uniform(4.3,5.8)+rng.uniform(0,6))+.0027*sine(2*pi*t*1.9+part)
            f=f*(1+rng.normal(0,.004)+drift-.04*exp(-t*14))
            ph=phase(f)+rng.uniform(0,2*pi)
            y=np.zeros_like(t)
            scale=(1+part*.031)*rng.uniform(.96,1.045)
            for k in range(1,int(4250/a)):
                fr=a*k/scale
                amp=(.15+sum(g*exp(-.5*((fr-center)/width)**2) for center,width,g in
                           [(705,89,1),(1120,133,.61),(2530,225,.53),(3310,310,.26)]))/k**1.24
                y+=sine(k*ph+.032*k)*amp
            y=unit(y)+.048*noise(t,1700,4500)
            e=clip(t/rng.uniform(.18,.68))**.84*clip((3.5-t)/rng.uniform(.43,.86))
            add(.05+j*.035+rng.uniform(0,.075),y*e*(.76+.24*clip((t-1.2)/.42)),.146,np.clip(pan+rng.uniform(-.42,.42),-.9,.9))
    for f in (73.42,110,146.83):horn(.16,f,2.96,.28,0,.6)
    for i,f in enumerate([587,880,1175,1480,1760]):
        t=clock(2.8)
        add(1.345+i*.126,(sine(2*pi*f*t)+.26*sine(2*pi*f*t*2.73))*env(t,.005,.54),.166,.54-i*.28)
    t=clock(4.3)
    for pan in [-.72,.72]:add(.1,noise(t,2600,9900)*env(t,1.6,1.88)*clip((3.4-t)*3),.144,pan)
def space(t60,wet):
    t=clock(t60*1.2)
    dry=mix.copy()
    for i in [0,1]:
        # Early reflections, then frequency dependent diffuse decay.
        ir=(noise(t,120,4800)*exp(-t*8.8/t60)+.66*noise(t,115,1340)*exp(-t*6.6/t60))
        ir*=clip((t-.017)/.046)
        ir=ir/np.linalg.norm(ir)
        for a in [.035,.063,.094,.168,.208]:
            ir[int(fs*rng.uniform(.95*a,1.1*a))]+=rng.uniform(.12,.34)
        tail=s.fftconvolve(dry[:,i]*.73+dry[:,1-i]*.27,ir)[:len(mix)]
        mix[:,i]+=tail*(rms(dry)/rms(tail))*wet
def loud(y):
    r=subprocess.run(['ffmpeg','-loglevel','info','-nostats','-f','f32le','-ar',str(fs),'-ac','2','-i','-','-af','ebur128=peak=true','-f','null','-'],input=y.astype('<f').tobytes(),capture_output=True).stderr.decode()
    return float(re.findall('I: +(-?[.0-9]+) LUFS',r)[-1]),float(re.findall('Peak: +(-?[.0-9]+) dBFS',r)[-1])
def master(name,goal):
    y=filt(mix,30,16200)
    y+=filt(y,175,3200,1)*.24
    y/=np.max(np.abs(y))
    y*=clip(clock(len(y)/fs+.001)[:len(y)]/.001)[:,None]*clip(np.arange(len(y))[::-1]/(.42*fs))[:,None]
    # Linked stereo compression retains the attack and keeps the decay audible.
    r=np.sqrt(np.maximum(0,ndi.uniform_filter1d(np.mean(y*y,axis=1),2205)))
    y*=np.clip((.11/(r+.001))**.48,.35,1.75)[:,None]
    y*=db(goal-loud(y)[0])
    for _ in range(3):
        peaks=ndi.maximum_filter1d(np.max(np.abs(y),axis=1),530)
        limit=ndi.uniform_filter1d(np.minimum(1,.85/(peaks+1e-6)),463)
        y*=limit[:,None]
        lu,pk=loud(y)
        if lu>=goal-.32:break
        y*=db(min(goal-lu,1.45))
    y*=db(min(-1.85-pk,goal-lu+.1))
    file=out/(name+'.mp3')
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(fs),'-ac','2','-i','-','-c:a','libmp3lame','-b:a','160k','-write_xing','1',str(file)],input=y.astype('<f').tobytes(),check=True)
    z=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(file),'-f','f32le','-']),'<f').reshape(-1,2)
    mono=np.repeat(np.mean(z,axis=1)[:,None],2,axis=1)
    print(name,len(z)/fs,loud(z),'mono',loud(mono),'small',loud(filt(mono,180,10500)),flush=True)
if __name__=='__main__':
    jobs={'impact':(5.25,2.5,.33,-13.4),'gavel':(3.35,2.3,.46,-14),'duel':(5.03,2.4,.39,-13.7),
     'dispatch':(3.31,1.85,.3,-14.6),'choir':(5.95,3.55,.56,-15),'warp':(5.14,2.2,.33,-14),'override':(4.55,2.13,.33,-14.2)}
    for i,(key,(length,hall,wet,goal)) in enumerate(jobs.items()):
        if sys.argv[1:] and key not in sys.argv[1:]:continue
        rng=np.random.default_rng(7050+i)
        mix=np.zeros((int(length*fs),2))
        globals()[key]()
        space(hall,wet)
        master(key,goal)
