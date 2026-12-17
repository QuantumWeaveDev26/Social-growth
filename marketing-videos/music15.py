# Original score for the ad (procedural, royalty-free). 28 s, 48 kHz stereo, mixed with the VO and ducked under it.
import numpy as np, json, subprocess, wave
SR=48000; DUR=15.0; N=int(SR*DUR); t=np.arange(N)/SR
rng=np.random.default_rng(7)
def note(f): return 440*2**((f-69)/12)
def env(n, a=0.01, r=0.3):
    e=np.ones(n); A=int(a*SR); R=int(r*SR)
    if A: e[:A]=np.linspace(0,1,A)
    if R and R<n: e[-R:]*=np.linspace(1,0,R)**2
    return e
def place(buf, sig, start):
    i=int(start*SR); j=min(len(buf), i+len(sig)); buf[i:j]+=sig[:j-i]
def lowpass(x, cutoff):
    # one-pole lowpass, cutoff may be an array
    c=np.broadcast_to(np.asarray(cutoff,float), x.shape)
    a=np.exp(-2*np.pi*c/SR); y=np.zeros_like(x); s=0.0
    for i in range(len(x)): s=(1-a[i])*x[i]+a[i]*s; y[i]=s
    return y
def pad(chord, dur, bright=1.0):
    n=int(dur*SR); tt=np.arange(n)/SR; out=np.zeros(n)
    for m in chord:
        for det in (-0.08,0.0,0.08):
            f=note(m+det); ph=rng.random()*6.28
            out+= (2*((tt*f+ph/6.28)%1)-1)*0.33  # saw
    out=lowpass(out, 900*bright)
    return out*env(n,0.6,1.2)*0.05
def kick(gain=0.5):
    n=int(0.45*SR); tt=np.arange(n)/SR
    f=45+120*np.exp(-tt*28); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt*7)*gain
def tick(gain=0.05):
    n=int(0.05*SR); x=rng.standard_normal(n)*np.exp(-np.arange(n)/SR*120)
    return np.diff(np.concatenate([[0],x]))*gain
def pluck(m, gain=0.08, dur=0.5):
    n=int(dur*SR); tt=np.arange(n)/SR; f=note(m)
    x=(np.sin(2*np.pi*f*tt)+0.4*np.sin(4*np.pi*f*tt)+0.15*np.sin(6*np.pi*f*tt))*np.exp(-tt*7)
    return x*gain
def boom():
    n=int(3.0*SR); tt=np.arange(n)/SR
    f=38+60*np.exp(-tt*6); low=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt*1.6)
    noise=lowpass(rng.standard_normal(n)*np.exp(-tt*3.5), 2500)*0.5
    return (low*0.9+noise*0.25)
L=np.zeros(N); R=np.zeros(N)
BPM=96; beat=60/BPM
# --- Part A (0-12.2s): tension. Am pad (dark), sub pulse on beats, clock ticks on 8ths
for i,(ch) in enumerate([[45,52,57,60],[41,48,53,57],[43,50,55,59]]):
    p=pad(ch, 2.6, 0.6); place(L,p,i*2.3); place(R,p,i*2.3+0.012)
b=0.0
while b<6.7:
    k=kick(0.35); place(L,k,b); place(R,k,b)
    b+=beat
b=beat/2
while b<6.65:
    tk=tick(0.06 if int(b/beat*2)%2 else 0.035); place(L,tk*0.8,b); place(R,tk,b+0.003)
    b+=beat/2
# riser 10.4 -> 12.24
RD=1.3; rs=int(RD*SR); tt=np.arange(rs)/SR
riser=lowpass(rng.standard_normal(rs), 300+6000*(tt/RD)**2)*(tt/RD)**2*0.35
sweep=np.sin(2*np.pi*np.cumsum(200+900*(tt/RD)**3)/SR)*(tt/RD)**2*0.05
place(L,riser+sweep,6.77-RD); place(R,riser*0.9+sweep,6.77-RD)
# --- impact at "Stop" 12.24
bm=boom(); place(L,bm,6.73); place(R,bm,6.73)
# --- Part B (14.0-22.6s): uplifting F - C - G - Am, kick + pluck arpeggio
prog=[[53,57,60,64],[48,55,60,64],[55,59,62,67],[57,60,64,69]]
start=8.2; bar=beat*4
for i in range(2):
    ch=prog[i%4]; p=pad(ch, bar+0.6, 1.6); place(L,p,start+i*bar); place(R,p,start+i*bar+0.01)
    for s in range(8):
        m=ch[[0,1,2,3,2,1,2,3][s]]+12
        pl=pluck(m,0.05); tpos=start+i*bar+s*beat/2
        place(L,pl*(0.7 if s%2 else 1),tpos); place(R,pl*(1 if s%2 else 0.7),tpos+0.004)
    for s in range(4):
        k=kick(0.42); place(L,k,start+i*bar+s*beat); place(R,k,start+i*bar+s*beat)
# --- Part C (22.6-28): resolve C major, bright, fade
p=pad([48,55,60,64,67],2.4,2.0); place(L,p,13.2); place(R,p,13.21)
for s,m in enumerate([72,76,79,84]):
    pl=pluck(m,0.06,1.2); place(L,pl,13.3+s*0.14); place(R,pl,13.32+s*0.14)
sh=boom()*0.25; place(L,sh,13.25); place(R,sh,13.25)
# simple reverb (exponential noise IR)
ir_n=int(1.6*SR); ir=rng.standard_normal(ir_n)*np.exp(-np.arange(ir_n)/SR*3.2); ir/=np.abs(ir).sum()/6
def conv(x):
    n=len(x)+len(ir)-1; F=np.fft.rfft; return np.fft.irfft(F(x,n)*F(ir,n),n)[:len(x)]
L=L+0.25*conv(L); R=R+0.25*conv(R)
fade=np.ones(N); fs=int(0.7*SR); fade[-fs:]=np.linspace(1,0,fs)
L*=fade; R*=fade
# --- VO + ducking
subprocess.run(["ffmpeg","-y","-loglevel","error","-i","public/vo15f.mp3","-ac","1","-ar",str(SR),"-f","f32le","vo.raw"],check=True)
vo=np.fromfile("vo.raw",dtype=np.float32).astype(float); vo=np.pad(vo,(0,max(0,N-len(vo))))[:N]
vo_off=0.2; vo=np.roll(vo,int(vo_off*SR)); vo[:int(vo_off*SR)]=0
words=[{"s":(x["s"]/1.12),"e":(x["e"]/1.12)} for x in json.load(open("words15.json"))]
duck=np.ones(N)
for w in words:
    i=int((w["s"]+vo_off-0.08)*SR); j=int((w["e"]+vo_off+0.12)*SR); duck[i:j]=0.55
k=int(0.08*SR); duck=np.convolve(duck,np.ones(k)/k,mode="same")
mL=L*duck; mR=R*duck
peak=max(np.abs(mL).max(),np.abs(mR).max()); mL/=peak/0.45; mR/=peak/0.45
voN=vo/ np.abs(vo).max()*0.85
outL=np.tanh((mL+voN)*1.1); outR=np.tanh((mR+voN)*1.1)
st=np.stack([outL,outR],1); st=(st/np.abs(st).max()*0.95*32767).astype(np.int16)
with wave.open("public/mix15.wav","wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(st.tobytes())
m=np.stack([mL,mR],1); m=(m/np.abs(m).max()*0.9*32767).astype(np.int16)
with wave.open("public/music15.wav","wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(m.tobytes())
print("ok")
