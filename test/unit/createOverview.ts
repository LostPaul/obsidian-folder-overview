import { Component, type MarkdownPostProcessorContext } from 'obsidian';
import { createPlugin } from '../../../../test/unit/createPlugin';
import type FolderNotesPlugin from '../../../main';
import { FolderOverview, type defaultOverviewSettings } from '../../src/FolderOverview';

export interface TestOverview {
	containerEl: HTMLElement;
	/** Draws the overview, as the plugin does for a code block. */
	create(): Promise<void>;
	overview: FolderOverview;
	/** Closes the block, as Obsidian does when the note is closed or the block is drawn again. */
	unload(): void;
}

/** The note with the overview. */
export const SOURCE_PATH = 'Garden/Overview.md';

export function createContext(component: Component): MarkdownPostProcessorContext {
	return {
		addChild: (child) => { component.addChild(child); },
		docId: '',
		frontmatter: null,
		getSectionInfo: () => null,
		sourcePath: SOURCE_PATH,
	};
}

/** Creates the plugin on a vault that has a note with an overview in it. */
export function createGarden(files: Record<string, string>): FolderNotesPlugin {
	return createPlugin({ [SOURCE_PATH]: '', ...files });
}

export function createOverview(
	plugin: FolderNotesPlugin, settings: Partial<defaultOverviewSettings> = {},
): TestOverview {
	const block = new Component();
	block.load();
	const context = createContext(block);
	const containerEl = document.body.createDiv();
	const el = containerEl.createDiv();
	const overview = new FolderOverview(plugin, context, '', el, {
		...plugin.settings.defaultOverview,
		autoSync: true,
		folderPath: 'Garden',
		includeTypes: ['folder', 'markdown'],
		showFolderNotes: true,
		sortByAsc: true,
		style: 'list',
		...settings,
	});
	// The defaults say nothing about the folder: that comes from the code block.
	overview.yaml.folderPath = settings.folderPath ?? 'Garden';
	overview.setSourceFolder();
	return {
		containerEl,
		create: () => overview.create(plugin, el, context),
		overview,
		unload: () => block.unload(),
	};
}

/** The names that the overview shows. The in-memory page has no innerText, so it stays a plain property. */
export function getNames({ containerEl }: Pick<TestOverview, 'containerEl'>): string[] {
	return [...containerEl.querySelectorAll<HTMLElement>('.folder-name-item, a.internal-link')]
		.map(({ innerText }) => innerText);
}
