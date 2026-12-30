const {chromium}=require('playwright')
const assert=require('node:assert/strict')
async function main(){
  const browser=await chromium.launch({channel:'msedge'})
  try{
    const context=await browser.newContext()
    const p=await context.newPage()
    await p.goto(process.env.PREVIEW_URL||'http://127.0.0.1:4174/',{timeout:45000})
    await p.waitForFunction(()=>navigator.serviceWorker.controller!==null)
    const urls=await p.evaluate(async()=>{
      const names=await caches.keys()
      const cache=await caches.open(names.find(k=>k.startsWith('yomi-shell-')))
      return (await cache.keys()).map(r=>r.url)
    })
    console.log('Recursos em cache',urls.length)
    assert.ok(urls.some(u=>u.endsWith('.js')))
    assert.ok(urls.every(s=>{const u=new URL(s);return u.origin===new URL(p.url()).origin&&!u.search&&!u.pathname.endsWith('.pdf')}))
    await context.setOffline(true)
    p.on('requestfailed',r=>console.log(r.url(),r.failure()))
    p.on('pageerror',e=>console.log(e.message))
    p.on('response',r=>console.log(r.url(),r.status(),r.fromServiceWorker()))
    await p.reload()
    console.log(p.url(),(await p.locator('body').innerText()).slice(0,180))
    await p.locator('.hero').waitFor({timeout:15000})
    await p.locator('nav a[href="#mangas"]').click()
    await p.getByRole('button',{name:'Buscar no Kitsu'}).click()
    await p.getByText(/Não foi possível consultar/).waitFor({timeout:8000})
    console.log('Interface offline e indisponibilidade do catálogo OK')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

