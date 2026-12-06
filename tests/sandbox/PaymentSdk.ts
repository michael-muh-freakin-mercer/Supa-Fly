import { once } from 'node:events';
import { createServer } from 'node:http';
import { chromium } from '@playwright/test';

// The Payment SDK's script, the same one the site's payment form loads.
const PAYMENT_SDK_URL = 'https://payment-wrapper.liteapi.travel/dist/liteAPIPayment.js?v=a1';

// Stripe's test card: any future expiry and any CVC. Nothing is charged in the sandbox.
const TEST_CARD = {
  number: '4242424242424242',
  expiry: '12 / 34',
  cvc: '123',
  postalCode: '37203',
};

/**
 * A page that draws the SDK's card form for one transaction, as the site's payment form does.
 * @param secretKey - The prebook's secret key.
 * @returns The HTML.
 */
const paymentPage = (secretKey: string) => `<!doctype html>
<html><head><meta charset="utf-8"><script src="${PAYMENT_SDK_URL}"></script></head>
<body><div id="pay"></div><script>
new LiteAPIPayment({
  publicKey: 'sandbox',
  secretKey: ${JSON.stringify(secretKey)},
  returnUrl: location.origin + '/paid',
  targetElement: '#pay',
  appearance: { theme: 'flat' },
  options: { business: { name: 'SpinTrip' } },
}).handlePayment();
</script></body></html>`;

/**
 * Pays one Payment SDK transaction with Stripe's test card in a headless browser, the way a traveler pays on the
 * site. A local page draws the SDK's form, so the dev server doesn't need to run.
 * @param secretKey - The prebook's secret key.
 * @returns Stripe's redirect status after paying: `succeeded` when the card went through.
 */
export const payWithTestCard = async (secretKey: string) => {
  const server = createServer((request, response) => {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(request.url === '/' ? paymentPage(secretKey) : '<!doctype html><p>Paid</p>');
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const browser = await chromium.launch();

  try {
    const page = await browser.newPage();
    await page.goto(`http://localhost:${port}/`);
    await page.locator('.lp-submit-button').waitFor({ timeout: 60_000 });
    const card = page.locator('iframe[title="Secure payment input frame"]').first().contentFrame();
    const number = card.locator('input[name="number"]');

    // The card is the first payment method listed; some layouts fold it until it's picked.
    if (!(await number.isVisible())) {
      await card.getByText('Card', { exact: true }).first().click();
    }

    await number.fill(TEST_CARD.number);
    await card.locator('input[name="expiry"]').fill(TEST_CARD.expiry);
    await card.locator('input[name="cvc"]').fill(TEST_CARD.cvc);
    const country = card.locator('select[name="country"]');

    if (await country.isVisible()) {
      await country.selectOption('US');
    }

    const postalCode = card.locator('input[name="postalCode"]');

    if (await postalCode.isVisible()) {
      await postalCode.fill(TEST_CARD.postalCode);
    }

    await page.locator('.lp-submit-button').click();
    await page.waitForURL(/\/paid/u, { timeout: 90_000 });

    return new URL(page.url()).searchParams.get('redirect_status');
  } finally {
    await browser.close();
    server.close();
  }
};
