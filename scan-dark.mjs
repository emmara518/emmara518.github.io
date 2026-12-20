import puppeteer from "puppeteer-core";
const B="http://localhost:3000";
const r=await fetch(B+"/api/v1/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:"student@dros-math.com",password:process.env.DEMO_USER_PASSWORD})});
const ck=(r.headers.getSetCookie?.()||[]).find(c=>c.startsWith("dros_session="))?.split(";")[0];
const b=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-dev-shm-usage"]});
const p=await b.newPage(); await p.setViewport({width:1440,height:1000});
const [n,v]=ck.split("="); await b.setCookie({name:n,value:v,domain:"localhost",path:"/"});
await p.goto(B+"/dashboard",{waitUntil:"networkidle2",timeout:60000});
const toggled = await p.evaluate(()=>{const b=[...document.querySelectorAll("button")].find(e=>/داكن|الوضع|theme/i.test(e.getAttribute("aria-label")||e.textContent||""));if(b){b.click();return b.getAttribute("aria-label")||b.textContent;}return null;});
console.log("toggle:",toggled);
await new Promise(r=>setTimeout(r,1500));
console.log("html class:", await p.evaluate(()=>document.documentElement.className+" | theme="+document.documentElement.getAttribute("data-theme")));
for (const url of ["/dashboard","/dashboard/invoices","/dashboard/exams","/dashboard/courses"]) {
  await p.goto(B+url,{waitUntil:"networkidle2",timeout:60000});
  await new Promise(r=>setTimeout(r,1000));
  const out=await p.evaluate(()=>{
    const bad=[];
    for (const e of document.querySelectorAll("*")) {
      if (!e.childNodes.length) continue;
      const own=[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim()).map(n=>n.textContent.trim()).join(" ");
      if (!own) continue;
      const cs=getComputedStyle(e); const c=cs.color.replace(/\s/g,"");
      if (c==="rgb(205,24,24)") bad.push({t:own.slice(0,20), cls:(e.className||"").toString().slice(0,60)});
    }
    return bad.slice(0,8);
  });
  console.log(url, JSON.stringify(out));
}
await b.close();
