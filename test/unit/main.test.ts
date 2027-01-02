import { expect, it, vi } from 'vitest';
import { Component, type PluginManifest } from 'obsidian';
import { App } from 'obsidian-test-mocks/obsidian';
import FolderOverviewPlugin from '../../src/main';
import { createContext, getNames, SOURCE_PATH } from './createOverview';

const manifest: PluginManifest = {
	id: 'folder-overview',
	name: 'Folder overview',
	version: '0.0.0',
	minAppVersion: '0.0.0',
	author: '',
	description: '',
};

it.each([
	['draws an overview', false, ['Rose']],
	['does not draw an overview that was closed before', true, []],
])('%s when the vault is ready', async (_name, isClosed, names) => {
	const app = App.createConfigured__({ files: { [SOURCE_PATH]: '', 'Garden/Rose.md': '' } }).asOriginalType__();
	const plugin = new FolderOverviewPlugin(app, manifest);
	let finishLayout!: () => unknown;
	vi.spyOn(app.workspace, 'onLayoutReady').mockImplementation((callback) => { finishLayout = callback; });
	const block = new Component();
	block.load();
	const containerEl = document.body.createDiv();
	await plugin.handleOverviewBlock('folderPath: Garden\nstyle: list', containerEl.createDiv(), createContext(block));
	expect(getNames({ containerEl })).toEqual([]);

	if (isClosed) block.unload();
	await finishLayout();
	await new Promise((resolve) => { setTimeout(resolve); });

	expect(getNames({ containerEl })).toEqual(names);
});
