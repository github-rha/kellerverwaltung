import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
	await page.goto('/')
	const getStarted = page.getByRole('button', { name: 'Get started' })
	const shown = await getStarted
		.waitFor({ state: 'visible', timeout: 3000 })
		.then(() => true)
		.catch(() => false)
	if (shown) {
		await getStarted.click()
		await getStarted.waitFor({ state: 'hidden' })
	}
})

test('dashboard loads', async ({ page }) => {
	await expect(page.locator('h1').first()).toHaveText('Kellerverwaltung')
	await expect(page.getByText('0 bottles total')).toBeVisible()
})

test('add wine and see it on dashboard', async ({ page }) => {
	await page.click('[aria-label="Add wine"]')

	await page.selectOption('#wine-type', 'red')
	await page.fill('#wine-producer', 'Test Producer')
	await page.fill('#wine-name', 'Test Riesling')
	await page.fill('#wine-vintage', '2020')
	await page.fill('#wine-bottles', '3')
	await page.click('button[type="submit"]')

	await expect(page.getByText('Test Riesling')).toBeVisible()
	await expect(page.getByText('3 bottles total')).toBeVisible()
})

test('+1 on wine detail increments count', async ({ page }) => {
	await page.click('[aria-label="Add wine"]')
	await page.fill('#wine-producer', 'Test Producer')
	await page.fill('#wine-name', 'Count Wine')
	await page.fill('#wine-vintage', '2019')
	await page.fill('#wine-bottles', '2')
	await page.click('button[type="submit"]')

	await page.getByText('Count Wine').click()
	await page.click('button[aria-label="+1"], button:has-text("+")')

	await expect(page.getByText('3', { exact: true })).toBeVisible()
})

test('type filter toggle shows and hides wines', async ({ page }) => {
	await page.click('[aria-label="Add wine"]')
	await page.selectOption('#wine-type', 'white')
	await page.fill('#wine-producer', 'Filter Producer')
	await page.fill('#wine-name', 'Filter Riesling')
	await page.fill('#wine-vintage', '2021')
	await page.fill('#wine-bottles', '1')
	await page.click('button[type="submit"]')

	await expect(page.getByText('Filter Riesling')).toBeVisible()

	await page.click('button[aria-label="Red"]')
	await expect(page.getByText('Filter Riesling')).not.toBeVisible()

	await page.click('button[aria-label="Red"]')
	await expect(page.getByText('Filter Riesling')).toBeVisible()
})

test('edit wine and see changes', async ({ page }) => {
	await page.click('[aria-label="Add wine"]')
	await page.fill('#wine-producer', 'Test Producer')
	await page.fill('#wine-name', 'Original Name')
	await page.fill('#wine-vintage', '2018')
	await page.fill('#wine-bottles', '1')
	await page.click('button[type="submit"]')

	await page.getByText('Original Name').click()
	await page.click('button:has-text("Edit")')
	await page.fill('#wine-name', 'Updated Name')
	await page.click('button[type="submit"]')

	await expect(page.getByText('Updated Name')).toBeVisible()
})

test('registers the service worker for offline use', async ({ page }) => {
	const scriptURL = await page.evaluate(async () => {
		const reg = await navigator.serviceWorker.ready
		return reg.active?.scriptURL ?? ''
	})
	expect(scriptURL).toMatch(/\/sw\.js$/)
})
