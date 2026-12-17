# Original score for the sports academy ad (procedural, royalty-free), mixed and ducked under the VO. 32 s.
import numpy as np, json, subprocess, wave
SR=48000; DUR=25.0; N=int(SR*DUR); rng=np.random.default_rng(11)
def note(m): return 440*2**((m-69)/12)
def place(b,s,t):
    i=int(t*SR); j=min(len(b),i+len(s))
    if 0<=i<len(b): b[i:j]+=s[:j-i]
def lp(x,c):
    a=np.exp(-2*np.pi*c/SR); y=np.empty_like(x); s=0.0
    for i in range(len(x)): s=(1-a)*x[i]+a*s; y[i]=s
    return y
def kick(g=0.5):
    n=int(0.35*SR); tt=np.arange(n)/SR; f=46+130*np.exp(-tt*30); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt*8)*g
def hat(g=0.04):
    n=int(0.05*SR); x=rng.standard_normal(n); x=np.diff(np.concatenate([[0],x]))*np.exp(-np.arange(n)/SR*90); return x*g
def clap(g=0.12):
    n=int(0.2*SR); x=lp(rng.standard_normal(n),3500)*np.exp(-np.arange(n)/SR*18); return x*g
def pluck(m,g=0.08,d=0.6):
    n=int(d*SR); tt=np.arange(n)/SR; f=note(m); return (np.sin(2*np.pi*f*tt)+0.35*np.sin(4*np.pi*f*tt)+0.12*np.sin(6*np.pi*f*tt))*np.exp(-tt*6)*g
def pad(ch,d,g=0.012,bright=1.0):
    n=int(d*SR); tt=np.arange(n)/SR; x=np.zeros(n)
    for m in ch:
        for det in (-0.07,0.07): x+=np.sin(2*np.pi*note(m+det)*tt)+0.3*bright*np.sin(2*np.pi*note(m+12+det)*tt)
    e=np.minimum(1,tt/0.3)*np.minimum(1,(d-tt)/0.4); return x*e*g
def whoosh(d=0.25,g=0.12):
    n=int(d*SR); tt=np.arange(n)/SR; return lp(rng.standard_normal(n),2500)*np.sin(np.pi*tt/d)**2*g
def boom(g=0.8):
    n=int(2.2*SR); tt=np.arange(n)/SR; f=36+70*np.exp(-tt*7); return (np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt*2)+lp(rng.standard_normal(n),2000)*np.exp(-tt*5)*0.2)*g
def bass(m,d,g=0.09):
    n=int(d*SR); tt=np.arange(n)/SR; f=note(m); x=np.sin(2*np.pi*f*tt)+0.4*np.sin(4*np.pi*f*tt); return x*np.minimum(1,tt/0.01)*np.exp(-tt*3)*g
L=np.zeros(N); R=np.zeros(N)
def st(s,t,d=0.008): place(L,s,t); place(R,s,t+d)
BPM=120; b=60/BPM
# 0-2.15 chaos: fast irregular ticks + low drone, riser into the logo
st(pad([45,51,57],2.2,0.009,0.3),0.0)
for i in range(26): st(hat(0.05 if i%3 else 0.08),0.05+i*0.08+rng.random()*0.03)
for i in range(3): st(kick(0.3),0.3+i*0.6)
rd=0.9; n=int(rd*SR); tt=np.arange(n)/SR
st(lp(rng.standard_normal(n),5000)*(tt/rd)**2*0.22+np.sin(2*np.pi*np.cumsum(260+1200*(tt/rd)**3)/SR)*(tt/rd)**2*0.04,2.15-rd)
st(boom(0.6),2.15)
# 2.2-7.95 build: kick on beats, pluck per channel, chord on "dashboard"
st(pad([48,55,60,64],5.8,0.011,1.0),2.2)
t=2.2
while t<7.9: st(kick(0.36),t); st(hat(0.03),t+b/2); t+=b
for at,m in [(3.94,72),(4.7,74),(5.39,76),(6.05,79)]: st(whoosh(0.18,0.06),at-0.18); st(pluck(m,0.08,0.7),at)
st(pad([48,55,60,64,67],1.4,0.018,1.8),7.06)
for i,m in enumerate([84,88,91]): st(pluck(m,0.05,0.9),7.06+i*0.09)
# 7.95-21.35 groove: four-on-floor, claps, bass, hats, progression
prog=[[45,52,57,60],[41,48,53,57],[48,55,60,64],[43,50,55,59]]; roots=[33,29,36,31]
bar=b*4; t0=7.95; i=0
while t0+i*bar<21.3:
    ts=t0+i*bar; ch=prog[i%4]
    st(pad(ch,bar+0.3,0.010,1.2),ts)
    for k in range(4):
        tk=ts+k*b
        if tk>21.3: break
        st(kick(0.4),tk); st(bass(roots[i%4],b*0.9),tk+b/2)
        if k%2==1: st(clap(0.11),tk)
        for h in range(2): st(hat(0.034 if h else 0.022),tk+h*b/2+b/4)
    i+=1
st(whoosh(0.3,0.09),10.45); st(pluck(81,0.07,0.8),10.75)
st(boom(0.4),12.6)
for at,m in [(15.06,69),(15.61,72),(16.45,74),(17.54,76)]: st(whoosh(0.2,0.07),at-0.2); st(pluck(m+12,0.08,0.7),at); st(pluck(m+19,0.035,0.7),at+0.004)
rd=0.8; n=int(rd*SR); tt=np.arange(n)/SR
st(lp(rng.standard_normal(n),6000)*(tt/rd)**2*0.18,18.52-rd+0.3)
for i,m in enumerate([76,79,84]): st(pluck(m,0.06,0.8),18.52+i*0.1)
st(pad([48,55,60,64,67],2.1,0.016,1.6),19.3)
# 21.35 CTA resolve
st(boom(0.45),21.35); st(pad([48,52,55,59,62,67],3.6,0.018,1.8),21.35)
t=21.35
while t<24.2: st(kick(0.28),t); st(hat(0.03),t+b/2); t+=b
for i,m in enumerate([84,88,91]): st(pluck(m,0.05,1.2),22.95+i*0.12)
# reverb + fade
irn=int(1.3*SR); ir=rng.standard_normal(irn)*np.exp(-np.arange(irn)/SR*3.5); ir/=np.abs(ir).sum()/5
def conv(x): n=len(x)+irn-1; return np.fft.irfft(np.fft.rfft(x,n)*np.fft.rfft(ir,n),n)[:len(x)]
L=L+0.22*conv(L); R=R+0.22*conv(R)
f=np.ones(N); fs=int(1.0*SR); f[-fs:]=np.linspace(1,0,fs); L*=f; R*=f
# --- VO + ducking
subprocess.run(["ffmpeg","-y","-loglevel","error","-i","public/out_vof.mp3","-ac","1","-ar",str(SR),"-f","f32le","svo.raw"],check=True)
vo=np.fromfile("svo.raw",dtype=np.float32).astype(float); OFF=0.3
vo=np.concatenate([np.zeros(int(OFF*SR)),vo]); vo=np.pad(vo,(0,max(0,N-len(vo))))[:N]
words=json.load(open("out_words.json"))
duck=np.ones(N)
for w,s,e in words: duck[int((s-0.08)*SR):int((e+0.12)*SR)]=0.5
k=int(0.08*SR); duck=np.convolve(duck,np.ones(k)/k,mode="same")
mL=L*duck; mR=R*duck; pk=max(np.abs(mL).max(),np.abs(mR).max()); mL/=pk/0.5; mR/=pk/0.5
voN=vo/np.abs(vo).max()*0.85
oL=np.tanh((mL+voN)*1.1); oR=np.tanh((mR+voN)*1.1)
out=np.stack([oL,oR],1); out=(out/np.abs(out).max()*0.95*32767).astype(np.int16)
with wave.open("public/outreach_mix.wav","wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(out.tobytes())
print("ok")
