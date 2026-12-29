import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

/** Makes a request, and gives the link that would be sent. */
async function ask(page: Page, what = 'The green bicycle') {
  await page.goto('/');
  await page.getByLabel('What should they film?').fill(what);
  await page.getByLabel('Your name').fill('Sana');
  await page.getByRole('button', { name: 'Make the link' }).click();
  return page.getByLabel('The link').inputValue();
}

/** A phone that is moved, but whose camera shows something that has nothing to do with it. */
const addSensor = (page: Page) =>
  page.addInitScript(() => {
    setInterval(() => {
      const rate = 40 * Math.sin(performance.now() / 700);
      const rotationRate = { alpha: rate, beta: -rate, gamma: 0 };
      dispatchEvent(new DeviceMotionEvent('devicemotion', { rotationRate }));
    }, 16);
    // The camera of this browser is wide. A phone that is held upright gives a tall picture.
    const open = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = () =>
      open({ video: { width: { exact: 480 }, height: { exact: 640 } } });
  });

const film = async (page: Page, link: string) => {
  await addSensor(page);
  await page.goto(link);
  await page.getByRole('button', { name: 'Start filming' }).click();
  await expect(page.getByText(/^(Turn|Tilt|Step|Go) /).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Save the film' })).toBeVisible({ timeout: 80_000 });
};

test('a request becomes a link that says everything, without telling the server', async ({
  page,
  context,
}) => {
  const sent: string[] = [];
  page.on('request', (request) => sent.push(request.url() + (request.postData() ?? '')));
  const link = await ask(page, 'سبز سائیکل');
  const other = await context.newPage();
  await other.goto(link);
  await expect(other.getByRole('heading', { name: 'Show Sana that it is real.' })).toBeVisible();
  await expect(other.getByText('سبز سائیکل')).toBeVisible();
  await expect(other.getByText(/Write \w+ \w+ on paper/)).toBeVisible();
  expect(sent.join(' ')).not.toContain(link.split('/film/')[1]);
  await page.reload();
  await expect(page.getByRole('button', { name: /^No\. \d+ سبز سائیکل/ })).toBeVisible();
  await page.getByRole('button', { name: 'Remove سبز سائیکل' }).click();
  await expect(page.getByText('سبز سائیکل')).toBeHidden();
});

test('a camera that does not move with the phone is refused, and the file says so too', async ({
  page,
  context,
}, info) => {
  const link = await ask(page);
  const phone = await context.newPage();
  await film(phone, link);
  await expect(phone.getByRole('button', { name: 'Film it again' })).toBeVisible();
  const waiting = phone.waitForEvent('download');
  await phone.getByRole('link', { name: 'Save the film' }).click();
  const path = info.outputPath('live-film.pdf');
  await (await waiting).saveAs(path);

  await page.goto('/#/check');
  await page.getByLabel('Choose the file').setInputFiles(path);
  await expect(page.getByText('Does not fit', { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(
    page.getByText('Nothing was changed after filming.', { exact: false }),
  ).toBeVisible();
  await expect(page.getByText('This request was not made on this device.')).toBeHidden();
  const place = page.getByRole('slider', { name: 'Place in the film' });
  expect(Number(await place.getAttribute('max'))).toBeGreaterThan(60);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('a device without a motion sensor says what to do', async ({ page }) => {
  await page.goto(await ask(page));
  await page.reload();
  await page.getByRole('button', { name: 'Start filming' }).click();
  await expect(page.getByRole('alert')).toContainText('This device does not feel movement.');
});

test('other files are refused', async ({ page }) => {
  await page.goto('/#/check');
  const file = { name: 'photo.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7') };
  await page.getByLabel('Choose the file').setInputFiles(file);
  await expect(page.getByRole('alert')).toContainText('no film from this website in "photo.pdf"');
});

test('a link that was cut says so', async ({ page }) => {
  await page.goto((await ask(page)).slice(0, -30));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'This link is not complete.' })).toBeVisible();
});

test('the pretend phone: an old film is caught', async ({ page }) => {
  await page.goto('/#/try');
  await page.getByRole('button', { name: /Somebody with an old film/ }).click();
  await expect(page.getByLabel('Move 1 of 6')).toBeVisible();
  await expect(page.getByText('Does not fit', { exact: true })).toBeVisible({ timeout: 90_000 });
});

test('the pretend phone: somebody honest goes the whole way', async ({ page }) => {
  await page.goto('/#/try');
  await page.getByRole('button', { name: /Somebody honest/ }).click();
  await expect(page.getByText(/^(Looks live|Not sure|Does not fit)$/)).toBeVisible({
    timeout: 90_000,
  });
  await expect(
    page.getByText('Whenever the phone turned, the picture turned with it.'),
  ).toBeVisible();
});

test('filming can be stopped', async ({ page }) => {
  await page.goto('/#/try');
  await page.getByRole('button', { name: /Somebody honest/ }).click();
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByRole('heading', { name: 'Who holds the phone?' })).toBeVisible();
});

test('without the server, it says so', async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
  await page.goto('/#/try');
  await page.getByRole('button', { name: /Somebody honest/ }).click();
  await expect(page.getByRole('alert')).toContainText('There is no connection to the server.');
});

for (const path of ['/', '/#/check', '/#/try']) {
  test(`no accessibility mistakes on ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}
