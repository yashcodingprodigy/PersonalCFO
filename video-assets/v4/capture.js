// Capture the HTML timeline frame-by-frame (transparent PNG) and overlay it on the base video with ffmpeg.
// usage: node capture.js <w> <h> <base.mp4> <out.mp4> [fps] [--stills t1,t2,...]
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
(async () => {
  const [w, h, base, out, fpsArg] = process.argv.slice(2);
  const fps = +(fpsArg || 30);
  const stillsArg = process.argv.find(a => a.startsWith('--stills='));
  const browser = await chromium.launch({ args: ['--disable-gpu', '--font-render-hinting=none'] });
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.resolve(__dirname, 'scenes.html') + `?w=${w}&h=${h}`);
  await page.waitForFunction('window.READY === true', null, { timeout: 60000 });
  const total = await page.evaluate('window.TOTAL');
  const tl = await page.evaluate('window.TIMELINE');
  require('fs').writeFileSync(path.resolve(__dirname, `timeline_${w}x${h}.json`), JSON.stringify({ total, tl }, null, 1));
  if (stillsArg) {
    for (const t of stillsArg.split('=')[1].split(',').map(Number)) {
      await page.evaluate(`window.renderAt(${t})`);
      await page.screenshot({ path: path.resolve(__dirname, `still_${w}x${h}_${t}.png`), omitBackground: true });
    }
    await browser.close(); console.log('stills done', total); return;
  }
  const n = Math.round(total * fps);
  const F0 = +(process.env.FROM || 0), F1 = Math.min(n, +(process.env.TO || n));
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-ss', String(F0 / fps), '-t', String((F1 - F0) / fps), '-i', base, '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
    '-filter_complex', '[0:v]setpts=PTS-STARTPTS[b];[1:v]setpts=PTS-STARTPTS[o];[b][o]overlay=0:0:format=auto:eof_action=pass,format=yuv420p[v]', '-map', '[v]', '-r', String(fps), '-frames:v', String(F1 - F0),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = F0; i < F1; i++) {
    await page.evaluate(`window.renderAt(${(i / fps).toFixed(4)})`);
    const buf = await page.screenshot({ omitBackground: true, type: 'png' });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 150 === 0) console.log(`frame ${i}/${n}`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  await browser.close();
  console.log('done', out);
})();
