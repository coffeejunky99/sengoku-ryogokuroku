import { expect, test } from '@playwright/test';

const sizes = [
  {width:568,height:320,touch:true},
  {width:844,height:390,touch:true},
  {width:1024,height:768,touch:true},
  {width:1366,height:768,touch:false},
  {width:1920,height:1080,touch:false},
] as const;
for (const {width,height,touch} of sizes) test(`production trial isolation ${String(width)}x${String(height)}`, async ({browser}, info) => {
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch});
  const page=await ctx.newPage();
  const errors:string[]=[];
  const external:string[]=[];
  const privateAssets:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',request=>{
    const url=new URL(request.url());
    if(url.origin!=='http://127.0.0.1:4174') external.push(request.url());
    if(/TileTrialScene|tile[-_]trial|kaizu.*pilot|terrain.*trial/i.test(url.pathname)) privateAssets.push(url.pathname);
  });
  for(const path of ['/','/?tile-trial=1&kaizu-pilot=1']){
    await page.goto(path);
    await expect(page.getByRole('status').filter({hasText:/^起動完了$/})).toBeVisible();
    const canvas=page.locator('canvas');
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toBeVisible();
    await expect(page.getByTestId('trial-selection-strip')).toHaveCount(0);
    await expect(page.getByTestId('trial-details-scroll-hint')).toHaveCount(0);
    await expect(page.getByTestId('trial-order-notice')).toHaveCount(0);
    await expect(page.getByTestId('trial-treasury')).toHaveCount(0);
    await expect(page.getByRole('button',{name:'試作用データで開始'})).toHaveCount(0);
    await expect(page.getByRole('button',{name:'内政へ'})).toHaveCount(0);
    await expect(page.getByRole('heading',{name:'城を選択してください'})).toBeVisible();
    await canvas.scrollIntoViewIfNeeded();
    await page.evaluate(()=>new Promise<void>(resolve=>{requestAnimationFrame(()=>{requestAnimationFrame(()=>{resolve();});});}));
    const bounds=await canvas.boundingBox();
    if(!bounds)throw new Error('normal map is missing');
    const x=bounds.x+bounds.width/2+(720-800)*.75;
    const y=bounds.y+bounds.height/2+(430-600)*.75;
    if(touch)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
    const panel=page.getByTestId('selected-castle-panel');
    await expect(panel.getByRole('heading',{name:'海津城'})).toBeVisible();
    await expect(panel.getByText('武田家')).toBeVisible();
    await expect(page.getByRole('region',{name:'海津城の内政試作'})).toHaveCount(0);
    const controls=page.getByTestId('game-time-controls');
    await expect(controls.getByRole('button',{name:'0倍速'})).toHaveAttribute('aria-pressed','true');
    const speed=controls.getByRole('button',{name:'2倍速'});
    if(touch)await speed.tap();else await speed.click();
    await expect(speed).toHaveAttribute('aria-pressed','true');
    await expect(controls.getByRole('button',{name:'0倍速'})).toBeEnabled();
    if(touch)await controls.getByRole('button',{name:'0倍速'}).tap();else await controls.getByRole('button',{name:'0倍速'}).click();
    expect(await page.evaluate(()=>localStorage.length+sessionStorage.length)).toBe(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  await page.screenshot({path:info.outputPath('normal-production.png')});
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
  expect(privateAssets).toEqual([]);
  await ctx.close();
});
