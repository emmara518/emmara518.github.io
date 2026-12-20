import puppeteer from "puppeteer-core";
const B="http://localhost:3000";
const r=await fetch(B+"/api/v1/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:"student@dros-math.com",password:process.env.DEMO_USER_PASSWORD})});
const ck=(r.headers.getSetCookie?.()||[]).find(c=>c.startsWith("dros_session="))?.split(";")[0];
const b=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-dev-shm-usage"]});
const p=await b.newPage(); await p.setViewport({width:1440,height:1000});
const [n,v]=ck.split("="); await b.setCookie({name:n,value:v,domain:"localhost",path:"/"});
await p.goto(B+"/dashboard",{waitUntil:"networkidle2",timeout:60000});
await p.evaluate(()=>{document.documentElement.classList.add("dark");document.documentElement.setAttribute("data-theme","dark");});
await new Promise(r=>setTimeout(r,800));
const out=await p.evaluate(()=>{
  const res=[];
  for (const e of document.querySelectorAll("a,button,span,div")) {
    const t=(e.textContent||"").trim();
    if(!/^(عرض الكل ←|\+ كورس جديد|← لوحة الطالب)$/.test(t)) continue;
    const cs=getComputedStyle(e);
    res.push({t, tag:e.tagName, cls:(e.className||"").toString().slice(0,80), color:cs.color});
  }
  const html=getComputedStyle(document.documentElement);
  return {res:res.slice(0,8), brandToken:html.getPropertyValue("--brand"), colorBrand:html.getPropertyValue("--color-brand")};
});
console.log(JSON.stringify(out,null,1));
await b.close();
