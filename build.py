import json,base64,io,subprocess
from PIL import Image
s=open("/home/claude/sim/engine.js").read(); t=open("/home/claude/sim/template.html").read()
tribs=json.loads(subprocess.check_output(["node","-e","console.log(JSON.stringify(require('/home/claude/sim/tribs.js')))"]))
for tr in tribs:
    im=Image.open(f"/home/claude/out/avatars/{tr['id']}.png").convert("RGB").resize((240,240),Image.LANCZOS)
    b=io.BytesIO(); im.save(b,"JPEG",quality=78); tr["img"]="data:image/jpeg;base64,"+base64.b64encode(b.getvalue()).decode()
ev=open("/home/claude/out/litty_lit_events.txt").read()
sig=open('/home/claude/sim/sig.js').read().replace('module.exports=','const SIGS=')
story=open('/home/claude/sim/story.js').read().replace('if(typeof module!=="undefined"&&module.exports) module.exports=STORY;','')
eng=story+'\n'+sig+'\n'+s.replace('if(typeof module!=="undefined"&&module.exports) module.exports=','//')
open("/home/claude/sim/index.html","w").write(t.replace("__EVENTS__",json.dumps(ev).replace("</","<\\/")).replace("__TRIBS__",json.dumps(tribs)).replace("__ENGINE__",eng).replace("__CAL__",open("/home/claude/sim/default_cal.json").read()))
