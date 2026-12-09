import { expect, test, type Browser, type Page } from '@playwright/test';

const SHOTS = process.env.E2E_SHOTS; // folder for screenshots, optional

async function as(browser: Browser, uid: string, name: string, mobile = false): Promise<Page> {
	const ctx = await browser.newContext({
		extraHTTPHeaders: {
			'X-authentik-uid': uid,
			'X-authentik-username': uid,
			// Headers are Latin-1 on the wire; Authentik sends UTF-8 bytes.
			'X-authentik-name': String.fromCharCode(...new TextEncoder().encode(name))
		},
		...(mobile
			? { viewport: { width: 390, height: 844 } }
			: { viewport: { width: 1280, height: 900 } })
	});
	return ctx.newPage();
}

async function shot(page: Page, name: string) {
	if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

test('collect, share, rate, reserve, gift and search', async ({ browser }) => {
	const jana = await as(browser, 'jana', 'Jana Müller');
	const tom = await as(browser, 'tom', 'Tom Graf');
	const mama = await as(browser, 'mama', 'Mama Müller');
	const stranger = await as(browser, 'fremd', 'Fremde Person');
	for (const p of [tom, mama, stranger]) await p.goto('/'); // they exist after their first visit

	// empty dex
	await jana.goto('/');
	await expect(jana.getByRole('heading', { name: 'Willkommen im GiftDex!' })).toBeVisible();
	// the greeting exists twice (phone: top row, larger screens: next to the menu), one is shown
	await expect(jana.getByText('👋 Jana').filter({ visible: true })).toHaveCount(1);
	await shot(jana, '01-empty');

	// first entry: a new person with her birthday
	await jana.getByRole('link', { name: 'Ersten Eintrag erstellen' }).click();
	await expect(jana.getByLabel('Für wen?')).toHaveValue('new');
	await jana.getByLabel('Name der neuen Person *').fill('Mama');
	await expect(jana.getByLabel('🎂 Geburtstag')).toBeChecked();
	await jana.getByLabel('Tag', { exact: true }).fill('24');
	await jana.getByLabel('Monat', { exact: true }).selectOption('12');
	await jana.getByLabel('Jahr', { exact: true }).fill('1962');
	await shot(jana, '02-entry-form');
	await jana.getByRole('button', { name: 'Eintragen' }).click();
	await expect(jana).toHaveURL(/\/a\/1$/);
	await expect(jana.getByRole('heading', { name: 'Mama · Geburtstag', level: 1 })).toBeVisible();
	await expect(jana.getByText(/24\.12\.1962 jedes Jahr/)).toBeVisible();

	// the profile is shared by all her occasions
	await jana.getByRole('link', { name: 'Profil', exact: true }).click();
	await jana.getByRole('link', { name: 'Bearbeiten' }).click();
	await jana.getByLabel('Spitzname').fill('Mami');
	await jana.locator('label:has(input[value="🦉"])').click();
	await jana.locator('label:has(input[value="lilac"])').click();
	for (const t of ['garden', 'books', 'food'])
		await jana.locator(`label:has(input[value="${t}"])`).click();
	await jana.getByLabel('💚 Mag').fill('Orchideen, Krimis, dunkle Schokolade');
	await jana.getByLabel('Schuhe').fill('39');
	await jana.getByRole('button', { name: 'Speichern' }).click();
	await expect(jana).toHaveURL(/\/p\/1$/);
	await expect(jana.getByRole('heading', { name: 'Mama', level: 1 })).toBeVisible();

	// second entry: the saved person from the dropdown, Christmas comes with its date
	await jana.goto('/');
	await jana.getByRole('link', { name: 'Eintrag', exact: true }).click();
	await expect(jana.getByLabel('Für wen?')).toHaveValue('1');
	await jana.locator('label:has(input[value="christmas"])').click();
	await expect(jana.getByLabel(/^Datum/)).toHaveValue(/-12-24$/);
	await jana.getByRole('button', { name: 'Eintragen' }).click();
	await expect(jana).toHaveURL(/\/a\/2$/);
	// picking the same occasion again leads to the same entry
	await jana.goto('/a/new?person=1&occasion=christmas');
	await jana.getByRole('button', { name: 'Eintragen' }).click();
	await expect(jana).toHaveURL(/\/a\/2$/);

	// ideas, collected per entry
	const ideas: [string, string, number, string][] = [
		['Orchidee Phalaenopsis', '39.90', 1, 'garden'],
		['Krimi-Abo für ein Jahr', '120', 2, 'books'],
		['Schoggi-Degustation', '65', 2, 'food'],
		['Gartenschere', '', 1, 'tools']
	];
	for (const [title, price, entry, category] of ideas) {
		await jana.goto(`/a/${entry}`);
		// empty list: a button; afterwards the "new idea" tile in front of the cards
		await jana.getByRole('link', { name: /^(Erste Idee erfassen|Neue Idee)$/ }).click();
		await jana.getByLabel('Was ist es? *').fill(title);
		if (price) await jana.getByLabel('Preis (CHF)').fill(price);
		if (title === 'Orchidee Phalaenopsis') await jana.getByLabel('🎁 Wer schenkt es?').fill('Oma');
		await jana.locator(`label:has(input[name="category"][value="${category}"])`).click();
		if (title.startsWith('Krimi')) await shot(jana, '03-idea-form');
		await jana.getByRole('button', { name: 'Idee speichern' }).click();
		await expect(jana).toHaveURL(new RegExp(`/a/${entry}$`));
	}
	await jana.goto('/a/1');
	await expect(jana.getByRole('heading', { level: 3 })).toHaveCount(2);
	await jana.goto('/a/2');
	await expect(jana.getByRole('heading', { level: 3 })).toHaveCount(2);

	// who gives what: suggestions in the form; moving the idea to Christmas
	await jana.goto('/a/1');
	await jana.getByRole('link', { name: 'Gartenschere' }).click();
	await jana.getByRole('link', { name: 'Bearbeiten' }).click();
	await jana.getByRole('button', { name: 'Oma', exact: true }).click();
	await expect(jana.getByLabel('🎁 Wer schenkt es?')).toHaveValue('Oma');
	await jana.getByLabel('🎁 Wer schenkt es?').fill('Wir');
	await jana.getByLabel('Für', { exact: true }).selectOption({ label: 'Mama · 🎄 Weihnachten' });
	await jana.getByRole('button', { name: 'Speichern' }).click();
	await expect(jana.getByText('🎁 Schenkt: Wir')).toBeVisible();
	await expect(jana.getByRole('link', { name: /Mama · 🎄 Weihnachten/ })).toBeVisible();
	await jana.goto('/ideas?group=giver');
	await expect(jana.getByRole('heading', { level: 2 })).toHaveText([
		/^🎁 Oma\s*1$/,
		/^🎁 Wir\s*1$/,
		/^🤷 Noch offen, wer schenkt\s*2$/
	]);
	await shot(jana, '03b-givers');
	await jana.goto('/a/2');
	await jana.getByRole('button', { name: 'Filter' }).click();
	await jana.getByLabel('Wer schenkt').selectOption('-');
	await expect(jana.getByRole('heading', { level: 3 })).toHaveCount(2);
	await jana.getByRole('button', { name: 'Filter zurücksetzen' }).click();
	await expect(jana.getByRole('heading', { level: 3 })).toHaveCount(3);

	// share with Tom (view) and protect from Mama: sharing is per person, with all occasions
	await jana.getByRole('link', { name: 'Teilen' }).click();
	await expect(jana).toHaveURL(/\/p\/1\/share$/);
	await jana.getByLabel('Person auswählen').selectOption({ label: 'Tom Graf (@tom)' });
	await jana.getByRole('button', { name: 'Teilen' }).click();
	await expect(jana.getByRole('listitem').filter({ hasText: 'Tom Graf' })).toBeVisible();
	await jana.getByLabel('GiftDex-Konto von Mama').selectOption({ label: 'Mama Müller (@mama)' });
	await jana.getByRole('button', { name: 'Speichern' }).click();
	await expect(jana.getByText('✔ Geschützt vor Mama Müller')).toBeVisible();
	await shot(jana, '04-share');

	// Tom collaborates
	await tom.goto('/');
	await expect(tom.getByRole('heading', { name: 'Mama' })).toHaveCount(2);
	await shot(tom, '05-dex-tom');
	await tom.getByRole('link', { name: /Mama · 🎂 Geburtstag/ }).click();
	await tom.getByRole('link', { name: 'Orchidee Phalaenopsis' }).click();
	await tom.getByRole('button', { name: '5 von 5 Herzen' }).click();
	await expect(tom.getByText('Ø 5.0 (1)')).toBeVisible();
	await tom.getByRole('button', { name: 'Als Favorit markieren' }).click();
	await expect(tom.getByRole('button', { name: 'Favorit entfernen' })).toBeVisible();
	await tom.getByRole('button', { name: /Reserviert/ }).click();
	await expect(tom.getByText(/Reserviert von Tom Graf/)).toBeVisible();
	await tom.getByLabel('Kommentar').fill('Ich kauf sie am Samstag auf dem Markt 🌸');
	await tom.getByRole('button', { name: 'Senden' }).click();
	await expect(tom.getByText('auf dem Markt')).toBeVisible();
	await shot(tom, '06-idea-detail');
	// Tom may not edit Jana's idea
	await expect(tom.getByRole('link', { name: 'Bearbeiten' })).toHaveCount(0);

	// Jana sees the reservation and gifts the Krimi-Abo
	await jana.goto('/a/1');
	await expect(jana.getByTitle('Reserviert von Tom Graf')).toBeVisible();
	await jana.goto('/a/2');
	await jana.getByRole('link', { name: 'Krimi-Abo für ein Jahr' }).click();
	await jana.getByRole('button', { name: /Verschenkt/ }).click();
	await expect(jana.getByText(/Verschenkt von Jana Müller/)).toBeVisible();
	await jana.goto('/a/2?tab=caught');
	await expect(jana.getByText('Krimi-Abo für ein Jahr')).toBeVisible();
	// the person's history covers all occasions
	await jana.goto('/p/1?tab=caught');
	await expect(jana.getByText(/🎄 Weihnachten · von Jana/)).toBeVisible();
	await shot(jana, '07-caught');

	// the person page lists her occasions
	await jana.goto('/p/1');
	await expect(jana.getByRole('heading', { level: 2 })).toHaveText(['Geburtstag', 'Weihnachten']);
	await shot(jana, '08-person');

	// sorting, grouping, filters over all ideas
	await jana.goto('/ideas');
	await jana.getByLabel('Gruppieren').selectOption('event');
	await expect(jana.getByRole('heading', { name: /Mama · 🎄 Weihnachten/ })).toBeVisible();
	await expect(jana).toHaveURL(/group=event/);
	await jana.getByLabel('Sortieren').selectOption('price_desc');
	await shot(jana, '08b-ideas-grouped');
	await jana.getByRole('button', { name: 'Filter' }).click();
	await jana.getByLabel('Höchstens (CHF)').fill('50');
	await expect(jana.getByRole('heading', { level: 3 })).toHaveCount(1);
	await jana.getByRole('button', { name: 'Filter zurücksetzen' }).first().click();
	await jana.getByRole('button', { name: '⭐ Meine Favoriten' }).click();
	await expect(jana.getByText('Keine Ideen passen zu diesen Filtern.')).toBeVisible();

	// all ideas grouped by person
	await jana.goto('/ideas?group=person');
	await expect(jana.getByRole('heading', { name: /Mama/ })).toBeVisible();
	await shot(jana, '09-all-ideas');

	// global search
	await jana.getByPlaceholder('Personen & Ideen suchen…').fill('schog');
	await jana.keyboard.press('Enter');
	await expect(jana.getByText('Schoggi-Degustation')).toBeVisible();
	await jana.goto('/search?q=orchid');
	await expect(jana.getByText('Orchidee Phalaenopsis')).toBeVisible();
	await shot(jana, '10-search');

	// Mama (linked) and strangers see nothing
	for (const p of [mama, stranger]) {
		await p.goto('/search?q=orchid');
		await expect(p.getByText('Nichts gefunden')).toBeVisible();
		const res = await p.goto('/p/1');
		expect(res?.status()).toBe(404);
		expect((await p.goto('/a/1'))?.status()).toBe(404);
		expect((await p.goto('/i/1'))?.status()).toBe(404);
		await p.goto('/');
		await expect(p.getByRole('heading', { name: 'Willkommen im GiftDex!' })).toBeVisible();
	}

	// dex overview + mobile
	await jana.goto('/');
	await expect(jana.getByText(/📅 .* · wird \d+/)).toBeVisible();
	await shot(jana, '11-dex');
	await jana.getByRole('tab', { name: '👤 Personen' }).click();
	await expect(jana).toHaveURL(/view=persons/);
	await expect(jana.getByRole('heading', { name: 'Mama' })).toHaveCount(1);
	const mobile = await as(browser, 'jana', 'Jana Müller', true);
	await mobile.goto('/a/1');
	await shot(mobile, '12-mobile-entry');
});

test('requires Authentik headers', async ({ request }) => {
	expect((await request.get('/', { headers: {} })).status()).toBe(401);
	expect((await request.get('/healthz')).status()).toBe(200);
});
