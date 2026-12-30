const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
async function run() {
  const browser = await chromium.launch({ channel: 'msedge' })
  const page = await browser.newPage({ viewport: { width: 1366, height: 850 } })
  page.setDefaultTimeout(16000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('requestfailed', (r) => console.log(r.url().slice(0, 120), r.failure()?.errorText))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const nav = (key) => page.locator('nav a[href="#' + key + '"]').click()
  const shot = async (name) => {
    if (process.env.CAPTURE) await page.screenshot({ path: '.local/' + name + '.jpg', quality: 75 })
  }
  try {
    await page.goto(process.env.PREVIEW_URL || 'http://127.0.0.1:4174/', { timeout: 45000 })
    await nav('mangas')
    await page.locator('details.manual summary').click()
    await page.locator('[name=title]').fill('Volume Especial')
    await button('Cadastrar').click()
    await page.locator('.edit summary').click()
    await page.locator('[name=groups]').fill('Clássicos, Fantasia, classicos')
    await page.locator('[name=author]').fill('Teste')
    await page.locator('.edit input[type=file]').setInputFiles(path.resolve('public/icon-192.png'))
    await page.locator('.previewCover').waitFor()
    await button('Salvar detalhes').click()
    await page.reload()
    await page.locator('.worktop .cover img').waitFor()
    await nav('biblioteca')
    await page.getByLabel('Coleções', { exact: true }).selectOption({ label: 'Fantasia' })
    await button('Ver em lista').click()
    await page.locator('.listLayout').waitFor()
    assert.equal(await page.locator('.books .card').count(), 1)
    console.log('Coleções, capa, persistência, filtros e lista OK')
    await nav('calendario')
    await button('Mês').click()
    await page.locator('input[type=date]').fill('2024-02-11')
    assert.equal(await page.locator('.week button').count(), 29)
    await page.setViewportSize({ width: 360, height: 800 })
    await shot('agenda')
    await button('Dia').click()
    await page.locator('input[type=date]').fill('2026-12-29')
    await page.getByLabel('Fuso horário').selectOption('America/Sao_Paulo')
    await button('Consultar grade').click()
    await page.waitForFunction(
      () =>
        document.querySelector('.event') ||
        document.querySelector('.agenda [role=status]')?.innerText.includes('incompleta'),
    )
    const events = await page.locator('.event').count()
    console.log(events, 'horários no navegador')
    await nav('animes')
    await page.getByLabel('Busca no Kitsu').fill('Frieren')
    await button('Buscar no Kitsu').click()
    await page.waitForFunction(
      () =>
        document.querySelector('.posters button') ||
        document.querySelector('.catalog [role=status]')?.innerText.includes('Não foi'),
    )
    await page.waitForTimeout(1600)
    await shot('catalogMobile')
    await page.setViewportSize({ width: 1366, height: 850 })
    await shot('catalog')
    assert.ok(await page.locator('.posters button').count())
    await page.locator('.posters button').first().click()
    await page.locator('dialog .info details').first().waitFor()
    await shot('info')
    await page.locator('dialog .btn').first().click()
    await page.keyboard.press('Escape')
    await nav('biblioteca')
    await page
      .getByText(/Frieren/)
      .first()
      .waitFor()
    assert(events > 0)
    assert.deepEqual(errors, [])
    console.log('Consulta real e navegação OK')
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
