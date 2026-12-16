const fs = require("node:fs");
const cp = require("node:child_process");
const os = require("node:os");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const root = "module/webroot/";
const html = fs.readFileSync(root+"index.html","utf8");
const app = fs.readFileSync(root+"app.js","utf8");
const langSource = fs.readFileSync(root+"i18n.js","utf8");
const cloud = app.match(/window\.CLOUDCLEAN_HTML =[\s\S]*?;\n(?=window\.bindCloudClean)/)[0];
const template = html.replace(/<script src="(?:i18n|app)\.js"><\/script>/g,"");
function inspect(locale,width) {
  const body=document.getElementById("sheetBody");
  const store=document.getElementById("panelStore");
  const sheet=document.getElementById("sheet");
  const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
  currentLang=locale;
  document.documentElement.lang=locale;
  translatePanels();
  sheet.style.transition="none";
  sheet.classList.add("show");
  const block=document.createElement("div");
  block.className="mini";
  block.innerHTML=window.CLOUDCLEAN_HTML;
  body.appendChild(block);
  const group=block.querySelector(".clean-actions");
  const [main,restore,refresh]=["cleanRun","cleanRestore","cleanRefresh"].map(id=>document.getElementById(id).getBoundingClientRect());
  const bounds=group.getBoundingClientRect();
  assert(Math.abs(main.width-bounds.width)<2,"primary width");
  assert(Math.abs(restore.top-refresh.top)<2,"secondary alignment");
  assert(restore.top>=main.bottom+6,"secondary row");
  assert(main.height<=100&&restore.height<=100&&refresh.height<=100,"oversized cloud button");
  assert(restore.width>=100&&refresh.width>=100,"narrow cloud button");
  const check=(root)=> {
    for(const g of root.querySelectorAll(".action-row,.clean-actions")){
      const r=g.getBoundingClientRect();
      if(!r.width)continue;
      assert(g.scrollWidth<=g.clientWidth+2,"action overflow");
      for(const b of g.querySelectorAll("button")){
        const q=b.getBoundingClientRect();
        if(!q.width)continue;
        assert(q.width>=Math.min(110,r.width)-2,"narrow button "+b.id);
        assert(q.height<=120,"oversized button "+b.id);
        assert(q.left>=r.left-2&&q.right<=r.right+2,"button overflow "+b.id);
      }
    }
  };
  check(body);
  body.replaceChildren();
  for(const id of ["cpulPanel","memPanel","grecPanel"]){
    const panel=document.getElementById(id);
    body.appendChild(panel);
    check(panel);
    for(const input of panel.querySelectorAll("input[type=range]")){
      const r=input.getBoundingClientRect(), p=input.parentElement.getBoundingClientRect();
      assert(r.width>50&&r.right<=p.right+2,"range overflow");
    }
    store.appendChild(panel);
  }
  return {locale,width,primary:[main.width,main.height],secondary:[restore.width,restore.height]};
}
const cases=[];
for(const locale of ["zh","en","ru"])for(const width of [320,360,390,420]){
  const script=langSource+"\nconst esc=s=>String(s);\n"+cloud+"\ntry{parent.postMessage({ok:true,result:("+inspect.toString()+")("+JSON.stringify(locale)+","+width+")},'*')}catch(e){parent.postMessage({ok:false,error:String(e),locale:"+JSON.stringify(locale)+",width:"+width+"},'*')}";
  const markup=template.replace("</body>","<script>"+script.replace(/<\/script/gi,"<\\/script")+"</script></body>");
  cases.push({width,markup});
}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"layout-"));
const file=path.join(dir,"test.html");
const outer='<!doctype html><meta charset="utf-8"><body data-result="PENDING"><pre id="results"></pre><script>const cases='+JSON.stringify(cases).replace(/</g,"\\u003c")+';const results=[];window.addEventListener("message",e=>{results.push(e.data);document.getElementById("results").textContent=JSON.stringify(results);if(results.length===cases.length)document.body.dataset.result=results.every(x=>x.ok)?"PASS":"FAIL"});for(const c of cases){const f=document.createElement("iframe");f.style.cssText="width:"+c.width+"px;height:900px;border:0;display:block";f.srcdoc=c.markup;document.body.appendChild(f)}</script></body>';
fs.writeFileSync(file,outer);
const browser=process.env.CHROME||"google-chrome";
const result=cp.spawnSync(browser,["--headless","--no-sandbox","--disable-dev-shm-usage","--disable-gpu","--no-first-run","--virtual-time-budget=7000","--dump-dom",pathToFileURL(file).href],{encoding:"utf8",timeout:60000,maxBuffer:20*1024*1024});
if(result.error)throw result.error;
const status=result.stdout.match(/<body data-result="([^"]+)"/);
const report=result.stdout.match(/<pre id="results">([\s\S]*?)<\/pre>/);
console.log(report?report[1]:result.stderr);
if(result.status!==0||!status||status[1]!=="PASS")process.exit(1);
console.log("PASS: 3 languages × 4 viewport widths");
