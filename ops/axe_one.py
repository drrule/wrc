import asyncio,sys,json
from playwright.async_api import async_playwright
AXE=open(__import__('os').environ.get('AXE','/tmp/axe/node_modules/axe-core/axe.min.js')).read()
U=sys.argv[1]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for name,vp in [('mobile',{'width':390,'height':844}),('desktop',{'width':1280,'height':900})]:
      pg=await b.new_page(viewport=vp,user_agent='Mozilla/5.0')
      await pg.goto(U,wait_until='networkidle'); await pg.add_script_tag(content=AXE)
      v=await pg.evaluate("async()=>{const r=await axe.run(document,{runOnly:['wcag2a','wcag2aa']});return r.violations.map(v=>v.id+':'+v.nodes.length)}")
      sw=await pg.evaluate("document.documentElement.scrollWidth>innerWidth")
      print(name,'axe',v,'page scrolls sideways',sw)
    await b.close()
asyncio.run(main())
