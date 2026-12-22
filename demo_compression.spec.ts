import { test, expect } from '@playwright/test';
import path from 'path';
import fs from 'fs';

test('Compress Demo.mp4 and download output file', async ({ page }) => {
  test.setTimeout(120000); // 2 min timeout for full encoding

  console.log('--- STARTING PLAYWRIGHT COMPRESSION TEST FOR DEMO.MP4 ---');
  page.on('console', msg => console.log('[BROWSER LOG]:', msg.text()));
  page.on('pageerror', err => console.error('[BROWSER ERROR]:', err.message));

  const standalonePath = 'file:///' + path.resolve('Shrinker_Studio_Standalone.html').replace(/\\/g, '/');
  console.log('Navigating to:', standalonePath);
  await page.goto(standalonePath);

  const fileInput = await page.$('#fileInput');
  expect(fileInput).not.toBeNull();

  const demoPath = path.resolve('Demo.mp4');
  console.log('Uploading file:', demoPath);
  await fileInput!.setInputFiles(demoPath);

  console.log('Waiting for queue item to process...');
  // Wait until completed badge appears or progress reaches 100%
  await page.waitForFunction(() => {
    const badge = document.querySelector('[id^="badge_"]');
    return badge && (badge.textContent?.includes('Done') || badge.textContent?.includes('Error'));
  }, { timeout: 90000 });

  const badgeText = await page.$eval('[id^="badge_"]', el => el.textContent);
  console.log('Final Queue Item Badge:', badgeText);

  // Trigger download
  const [ download ] = await Promise.all([
    page.waitForEvent('download'),
    page.click('button:has-text("Save Video"), button:has-text("Download")')
  ]);

  const savePath = path.resolve('scratch/output_demo.mp4');
  await download.saveAs(savePath);
  console.log('Downloaded output video saved to:', savePath);
  console.log('Output file size:', fs.statSync(savePath).size, 'bytes');
});
