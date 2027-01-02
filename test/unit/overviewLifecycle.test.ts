import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Menu, Notice } from 'obsidian';
import type FolderNotesPlugin from '../../../main';
import { createGarden, createOverview, getNames, SOURCE_PATH, type TestOverview } from './createOverview';

const REFRESH_DELAY_MS = 300;
const files = { 'Garden/Rose.md': '' };

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
	document.body.empty();
});

/** Lets all work that waits for a promise, but not for a timer, finish. */
async function settle(): Promise<void> {
	await new Promise((resolve) => { setImmediate(resolve); });
}

async function waitForRefresh(): Promise<void> {
	await vi.advanceTimersByTimeAsync(REFRESH_DELAY_MS);
	await settle();
}

/** Counts how often the list is drawn: each time starts with an empty list. */
function countRenders(listEl: HTMLElement): () => number {
	const empty = vi.spyOn(listEl, 'empty');
	return () => empty.mock.calls.length;
}

/** The functions that wait for a change in the vault. Obsidian keeps them under this name. */
function countVaultListeners(plugin: FolderNotesPlugin): number {
	const { _: listeners } = plugin.app.vault as unknown as { _: Record<string, unknown[] | undefined> };
	return Object.values(listeners).reduce((count, list) => count + (list?.length ?? 0), 0);
}

/** Front Matter Title, which gives a title only when the test says so. */
function delayTitles(plugin: FolderNotesPlugin): (title: string) => void {
	let give!: (title: string) => void;
	const title = new Promise<string>((resolve) => { give = resolve; });
	Object.assign(plugin, { fmtpHandler: { getNewFileName: () => title, resolveTitle: () => null } });
	return give;
}

/** Closes the block while the overview looks at a file for the given time, in the middle of its work. */
function closeDuringLookup(test: TestOverview, plugin: FolderNotesPlugin, path: string, time: number): void {
	const file = plugin.app.vault.getFileByPath(path)!;
	const { extension } = file;
	let count = 0;
	Object.defineProperty(file, 'extension', {
		get: () => {
			count++;
			if (count === time) test.unload();
			return extension;
		},
	});
}

describe('a change in the vault', () => {
	it('draws the list once, no matter how many changes there were before', async () => {
		const plugin = createGarden(files);
		const test = createOverview(plugin);
		await test.create();
		await settle();
		expect(getNames(test)).toEqual(['Rose']);
		const getRenders = countRenders(test.overview.listEl!);

		for (let number = 1; number <= 8; number++) {
			await plugin.app.vault.rename(plugin.app.vault.getFileByPath(
				number === 1 ? 'Garden/Rose.md' : `Garden/Rose ${number - 1}.md`,
			)!, `Garden/Rose ${number}.md`);
			await waitForRefresh();

			expect(getNames(test)).toEqual([`Rose ${number}`]);
			expect(getRenders()).toBe(number);
		}
	});

	it('draws the list once for many changes at the same time', async () => {
		const plugin = createGarden(files);
		const test = createOverview(plugin);
		await test.create();
		await settle();
		const getRenders = countRenders(test.overview.listEl!);

		for (let number = 1; number <= 20; number++) {
			await plugin.app.vault.create(`Garden/Tulip ${number}.md`, '');
		}
		expect(getRenders()).toBe(0);
		await waitForRefresh();

		expect(getRenders()).toBe(1);
		expect(getNames(test)).toHaveLength(21);
	});

	it('does not change the list if "Auto sync" is off', async () => {
		const plugin = createGarden(files);
		const test = createOverview(plugin, { autoSync: false });
		await test.create();
		await settle();

		await plugin.app.vault.create('Garden/Tulip.md', '');
		await waitForRefresh();

		expect(getNames(test)).toEqual(['Rose']);
	});
});

describe('closing the block', () => {
	it('cancels a refresh that is still waiting', async () => {
		const plugin = createGarden(files);
		const test = createOverview(plugin);
		await test.create();
		await settle();
		const getRenders = countRenders(test.overview.listEl!);
		await plugin.app.vault.create('Garden/Tulip.md', '');
		expect(vi.getTimerCount()).toBe(1);

		test.unload();

		expect(vi.getTimerCount()).toBe(0);
		await plugin.app.vault.create('Garden/Lily.md', '');
		test.overview.handleVaultChange('created');
		expect(vi.getTimerCount()).toBe(0);
		await waitForRefresh();
		expect(getRenders()).toBe(0);
		expect(getNames(test)).toEqual(['Rose']);
	});

	it('stops listening to the vault, also after many blocks', async () => {
		const plugin = createGarden(files);
		const listenersBefore = countVaultListeners(plugin);

		for (let count = 0; count < 20; count++) {
			const test = createOverview(plugin);
			await test.create();
			expect(countVaultListeners(plugin)).toBe(listenersBefore + 3);
			test.unload();
			expect(countVaultListeners(plugin)).toBe(listenersBefore);
		}
	});

	it('stops a list that is being drawn', async () => {
		const plugin = createGarden(files);
		const test = createOverview(plugin, { showTitle: false });
		const creating = test.create();

		test.unload();
		await creating;
		await settle();

		expect(test.containerEl.querySelector('.folder-overview-list')).not.toBeNull();
		expect(getNames(test)).toEqual([]);
		expect(vi.getTimerCount()).toBe(0);
	});

	it('stops before the edit button while it looks up the files', async () => {
		const plugin = createGarden(files);
		const test = createOverview(plugin);
		closeDuringLookup(test, plugin, 'Garden/Rose.md', 1);

		await test.create();
		await settle();

		expect(getNames(test)).toEqual([]);
		expect(test.containerEl.querySelector('.folder-overview-edit-button')).toBeNull();
	});

	it('stops the list while it looks up the files again', async () => {
		const plugin = createGarden(files);
		const test = createOverview(plugin);
		closeDuringLookup(test, plugin, 'Garden/Rose.md', 2);

		await test.create();
		await settle();

		expect(test.containerEl.querySelector('.folder-overview-edit-button')).not.toBeNull();
		expect(getNames(test)).toEqual([]);
	});

	it('stops the list while it looks up the files of a folder in it', async () => {
		const plugin = createGarden({ 'Garden/Trees/Oak.md': '' });
		const test = createOverview(plugin, { depth: 2 });
		closeDuringLookup(test, plugin, 'Garden/Trees/Oak.md', 1);

		await test.create();
		await settle();

		expect(getNames(test)).toEqual(['Trees']);
		expect(test.containerEl.querySelector('.folder-list ul')).toBeNull();
	});

	it('stops drawing the files of a folder in the list', async () => {
		const plugin = createGarden({ 'Garden/Trees/Oak.md': '' });
		const test = createOverview(plugin, { depth: 2 });
		const observer = new MutationObserver(() => {
			// The folder is in the list now, and its files are still being looked up.
			if (getNames(test).includes('Trees')) test.unload();
		});
		observer.observe(test.containerEl, { childList: true, subtree: true });

		await test.create();
		await settle();
		observer.disconnect();

		expect(getNames(test)).toEqual(['Trees']);
	});

	it('draws nothing after a title that came too late', async () => {
		const plugin = createGarden(files);
		const giveTitle = delayTitles(plugin);
		const test = createOverview(plugin, { showTitle: true, title: 'All of {{fmtpFileName}}' });
		const creating = test.create();
		await settle();

		test.unload();
		giveTitle('My garden');
		await creating;
		await settle();

		expect(test.containerEl.querySelector<HTMLElement>('.folder-overview-title')!.innerText).toBeUndefined();
		expect(getNames(test)).toEqual([]);
		expect(vi.getTimerCount()).toBe(0);
	});

	it('does not report a missing folder after a title that came too late', async () => {
		const showNotice = vi.spyOn(Notice.prototype, 'constructor__' as never);
		const plugin = createGarden(files);
		const giveTitle = delayTitles(plugin);
		const closed = createOverview(plugin, { folderPath: 'Yard', showTitle: true });
		const open = createOverview(plugin, { folderPath: 'Yard', showTitle: true });
		const creating = [closed.create(), open.create()];

		closed.unload();
		giveTitle('My garden');
		await Promise.all(creating);

		expect(showNotice).toHaveBeenCalledOnce();
		expect(closed.containerEl.querySelector('.folder-overview-edit-button')).toBeNull();
		expect(open.containerEl.querySelector('.folder-overview-edit-button')).not.toBeNull();
	});

	it('does not write the title of a note that came too late', async () => {
		const plugin = createGarden({ 'Garden/Map.canvas': '' });
		const giveTitle = delayTitles(plugin);
		const test = createOverview(plugin, {
			disableFileTag: false, fmtpIntegration: true, includeTypes: ['all'], showTitle: false,
		});
		await test.create();
		await settle();
		const linkEl = test.containerEl.querySelector<HTMLElement>('a.internal-link')!;

		test.unload();
		giveTitle('Map of the garden');
		await settle();

		expect(linkEl.innerText).toBeUndefined();
		expect(test.containerEl.querySelector('.nav-file-tag')).toBeNull();
	});

	it('cancels the change of the link list in the note', async () => {
		const linkList = '<span class="fv-link-list-start" id="1"></span>\n<span class="fv-link-list-end" id="1"></span>';
		const plugin = createGarden({ ...files, [SOURCE_PATH]: linkList });
		const note = plugin.app.vault.getFileByPath(SOURCE_PATH)!;
		const closed = createOverview(plugin, { useActualLinks: true });
		closed.overview.yaml.id = '1';
		await closed.create();

		closed.unload();
		expect(vi.getTimerCount()).toBe(0);
		await vi.advanceTimersByTimeAsync(closed.overview.LINK_LIST_UPDATE_DELAY_MS);
		await settle();
		expect(await plugin.app.vault.read(note)).toBe(linkList);

		const open = createOverview(plugin, { useActualLinks: true });
		open.overview.yaml.id = '1';
		await open.create();
		await vi.advanceTimersByTimeAsync(open.overview.LINK_LIST_UPDATE_DELAY_MS);
		await settle();
		expect(await plugin.app.vault.read(note)).toContain('[[Garden/Rose.md|Rose]]');
	});

	it('takes the context menu off the block', async () => {
		const showMenu = vi.spyOn(Menu.prototype, 'showAtPosition').mockReturnThis();
		const test = createOverview(createGarden(files));
		await test.create();
		test.containerEl.dispatchEvent(new MouseEvent('contextmenu'));
		expect(showMenu).toHaveBeenCalledOnce();

		test.unload();
		test.containerEl.dispatchEvent(new MouseEvent('contextmenu'));

		expect(showMenu).toHaveBeenCalledOnce();
	});
});
