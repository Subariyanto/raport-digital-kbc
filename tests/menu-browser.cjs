const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const assert = require('assert/strict');
const base = process.env.QA_BASE || 'http://127.0.0.1:4179/raport-digital-kbc';
(async () => {
  const browser = await chromium.launch({ headless: true });
  for (const viewport of [{ width: 1365, height: 768 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport });
    await context.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.continue() : route.abort());
    await context.addInitScript(() => {
      if (localStorage.getItem('menu-qa-seeded')) return;
      localStorage.setItem('menu-qa-seeded', '1');
      const user = { id: 'synthetic-menu-owner', nama: 'Synthetic QA', email: 'qa@example.invalid', role: 'user', tier: 'full', msd: 'MA Sintetis' };
      localStorage.setItem('rdmkbc_v1_users', JSON.stringify([user]));
      localStorage.setItem('rdmkbc_v1_session', user.id);
      localStorage.setItem('rdm_seed_version', 'v2-empty');
      localStorage.setItem('rdm_madrasah', JSON.stringify({ id: 'synthetic-m', nama: 'MA Sintetis' }));
      localStorage.setItem('rdm_nilai', '[]');
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${base}/impor-legger`);
    const heading = name => page.locator('main').getByRole('heading', { name, exact: true });
    async function headingOnScreen(name) {
      await heading(name).waitFor();
      await page.waitForFunction(() => { const y = document.querySelector('main h1')?.getBoundingClientRect().top; return y >= 0 && y < innerHeight; });
    }
    await headingOnScreen('Impor Excel RDM');
    assert.equal(await page.getByLabel('Berkas Legger XLSX').isVisible(), true);
    assert.equal(await page.getByLabel('Berkas Legger XLSX').isDisabled(), false);
    assert.equal(await page.getByRole('button', { name: 'Ikat akun & madrasah' }).isDisabled(), true);
    await page.screenshot({ path: `/tmp/kbc-excel-${viewport.width}.png` });
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    assert.equal(await page.locator('main').getByRole('link', { name: 'Backup/Pulihkan JSON', exact: true }).count(), 0);
    if (viewport.width < 1024) await page.getByRole('button', { name: 'Buka menu' }).click();
    await page.locator('nav').getByRole('link', { name: 'Backup/Pulihkan JSON', exact: true }).click();
    await headingOnScreen('Backup/Pulihkan JSON');
    assert.equal(await page.getByRole('button', { name: 'Unduh Backup JSON' }).isVisible(), true);
    assert.equal(await page.locator('input[accept=".xlsx"]').count(), 0);
    const system = page.locator('nav > div').filter({ has: page.getByText('Sistem', { exact: true }) });
    assert.equal(await system.getByRole('link', { name: 'Backup/Pulihkan JSON', exact: true }).count(), 1);
    const before = await page.evaluate(() => localStorage.getItem('rdm_nilai'));
    const dialog = page.waitForEvent('dialog');
    await page.getByLabel('Pilih Backup JSON', { exact: true }).setInputFiles({ name: 'synthetic-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ nilai: [{ id: 'must-not-write' }] })) });
    const confirm = await dialog;
    assert.match(confirm.message(), /tidak memeriksa kepemilikan/);
    await confirm.dismiss();
    await page.waitForFunction(() => !document.querySelector('input[type=file]').disabled);
    assert.equal(await page.evaluate(() => localStorage.getItem('rdm_nilai')), before);
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Unduh Backup JSON' }).click();
    assert.match((await downloadPromise).suggestedFilename(), /\.json$/);
    await page.screenshot({ path: `/tmp/kbc-json-${viewport.width}.png` });
    if (viewport.width < 1024) await page.getByRole('button', { name: 'Buka menu' }).click();
    await page.locator('nav').getByRole('link', { name: 'Impor Excel RDM', exact: true }).click();
    await headingOnScreen('Impor Excel RDM');
    await page.getByText('Saya memastikan semua data').click();
    await page.getByRole('button', { name: 'Ikat akun & madrasah' }).click();
    assert.equal(await page.getByLabel('Berkas Legger XLSX').isEnabled(), true);
    assert.equal(await page.evaluate(() => localStorage.getItem('rdm_nilai')), before);
    assert.deepEqual(errors, []);
    console.log(`PASS ${base} viewport=${viewport.width}: distinct routes/headings, heading on navigation, Excel enabled before bind, targeted mapping after consent, JSON in Sistem, canceled restore no write, JSON download, no page errors`);
    await context.close();
  }
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
