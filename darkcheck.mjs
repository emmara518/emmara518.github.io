import puppeteer from "puppeteer-core";
const B="http://localhost:3000";
const r=await fetch(B+"/api/v1/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:"student@dros-math.com",password:process.env.DEMO_USER_PASSWORD})});
const ck=(r.headers.getSetCookie?.()||[]).find(c=>c.startsWith("dros_session="))?.split(";")[0];
const b=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-dev-shm-usage"]});
const p=await b.newPage(); await p.setViewport({width:1440,height:1000});
const [n,v]=ck.split("="); await b.setCookie({name:n,value:v,domain:"localhost",path:"/"});
await p.goto(B+"/dashboard",{waitUntil:"networkidle2",timeout:60000});
await p.evaluate(()=>{localStorage.setItem("dros-theme","dark"); document.documentElement.classList.add("dark");});
for (const url of ["/dashboard","/dashboard/invoices","/dashboard/exams","/dashboard/courses"]) {
  await p.goto(B+url,{waitUntil:"networkidle2",timeout:60000});
  await new Promise(r=>setTimeout(r,1200));
  const out=await p.evaluate(()=>{
    const els=[...document.querySelectorAll("a,button,span,p")].filter(e=>/لوحة الطالب|عرض الكل|كورس جديد/.test(e.textContent||"")&&e.children.length<3);
    return els.slice(0,3).map(e=>{const cs=getComputedStyle(e);return {t:(e.textContent||"").trim().slice(0,16), color:cs.color, bg:cs.backgroundColor};});
  });
  console.log(url, JSON.stringify(out));
}
await b.close();
