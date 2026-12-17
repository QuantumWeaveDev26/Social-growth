# Generate per-sport VO (one TTS call each), slice into lines, fit each line into its scene slot, mix with the original score.
import json, base64, subprocess, urllib.request, sys, wave, numpy as np, os
SR=48000; DUR=32.0; N=int(SR*DUR)
P=open('/tmp/claude-0/ttspath').read().strip()
URL=f"https://n8n.srv1871828.hstgr.cloud/webhook/{P}"
T0=[9.45,12.3,14.35,16.5,18.8,21.4,23.72]
SLOTS=[(1.45,2.85),(2.95,4.75),(4.86,6.5),(6.6,9.4)]+[(T0[i]+0.07,T0[i+1]-0.06) for i in range(6)]+[(23.78,25.8),(25.87,27.45),(27.54,29.55),(29.62,31.3)]
# score (built once) — reuse the sports score up to its VO section
src=open('music_sports_qw.py').read(); src=src[:src.index('# --- VO + ducking')]
g={}; exec(src,g); ML,MR=g['L'],g['R']
lines=json.load(open('sport_vo_lines.json'))
def dec(path):
    subprocess.run(["ffmpeg","-y","-loglevel","error","-i",path,"-ac","1","-ar",str(SR),"-f","f32le","/tmp/claude-0/v.raw"],check=True)
    return np.fromfile("/tmp/claude-0/v.raw",dtype=np.float32).astype(float)
def tempo(x,k):
    if abs(k-1)<0.01: return x
    x.astype(np.float32).tofile("/tmp/claude-0/a.raw")
    subprocess.run(["ffmpeg","-y","-loglevel","error","-f","f32le","-ar",str(SR),"-ac","1","-i","/tmp/claude-0/a.raw","-af",f"atempo={k:.4f}","-f","f32le","/tmp/claude-0/b.raw"],check=True)
    return np.fromfile("/tmp/claude-0/b.raw",dtype=np.float32).astype(float)
for sp in (sys.argv[1:] or lines):
    L=lines[sp]; text=" ".join(L)
    cache=f"public/sport_{sp}_vo.json"
    if not os.path.exists(cache):
        body=json.dumps({"text":text,"voice_id":"EXAVITQu4vr4xnSDxMaL","model_id":"eleven_v4"}).encode()
        r=json.loads(urllib.request.urlopen(urllib.request.Request(URL,data=body,headers={"Content-Type":"application/json"}),timeout=300).read())
        open(f"public/sport_{sp}_vo.mp3","wb").write(base64.b64decode(r["audio_base64"])); json.dump(r["alignment"],open(cache,"w"))
    al=json.load(open(cache)); cs=al["character_start_times_seconds"]; ce=al["character_end_times_seconds"]
    assert "".join(al["characters"])==text, "alignment text mismatch"
    raw=dec(f"public/sport_{sp}_vo.mp3"); vo=np.zeros(N); duck=np.ones(N); off=0; report=[]
    for i,(ln,(a,b)) in enumerate(zip(L,SLOTS)):
        s=cs[off]; e=ce[off+len(ln)-1]; off+=len(ln)+1
        seg=raw[max(0,int((s-0.03)*SR)):int((e+0.09)*SR)]
        if ln.startswith("Book a demo") and os.path.exists("public/vo_cta.wav"):  # separately recorded, clean ending
            seg=dec("public/vo_cta.wav"); b=a+len(seg)/SR
        k=min(1.4,max(1.0,(len(seg)/SR)/(b-a)))
        seg=tempo(seg,k); fade=int(0.01*SR); seg[:fade]*=np.linspace(0,1,fade); seg[-fade:]*=np.linspace(1,0,fade)
        i0=int(a*SR); j=min(N,i0+len(seg)); vo[i0:j]+=seg[:j-i0]; duck[max(0,i0-int(0.08*SR)):j+int(0.12*SR)]=0.42
        report.append(f"{i}:{(len(seg)/SR):.2f}/{b-a:.2f}x{k:.2f}")
    kk=int(0.08*SR); duck=np.convolve(duck,np.ones(kk)/kk,mode="same")
    mL=ML*duck; mR=MR*duck; pk=max(np.abs(mL).max(),np.abs(mR).max()); mL/=pk/0.42; mR/=pk/0.42
    voN=vo/np.abs(vo).max()*0.88
    oL=np.tanh((mL+voN)*1.1); oR=np.tanh((mR+voN)*1.1)
    out=np.stack([oL,oR],1); out=(out/np.abs(out).max()*0.95*32767).astype(np.int16)
    with wave.open(f"public/sport_{sp}_mix.wav","wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(out.tobytes())
    subprocess.run(["ffmpeg","-y","-loglevel","error","-i",f"public/sport_{sp}_mix.wav","-b:a","192k",f"public/sport_{sp}_mix.mp3"],check=True)
    print(sp," ".join(report))
