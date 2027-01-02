import { afterEach, describe, expect, it, vi } from 'vitest';
import { OverviewBlockLifecycle } from '../../src/utils/OverviewBlockLifecycle';

interface Block {
	el: HTMLElement;
	/** Replaces the edit button, as Obsidian does when it draws the block again. */
	replaceButton(): HTMLElement;
}

const lifecycles: OverviewBlockLifecycle[] = [];

afterEach(() => {
	lifecycles.splice(0).forEach((lifecycle) => lifecycle.unload());
	document.body.empty();
});

/** Current versions of Obsidian put the edit button into an element of its own, older ones do not. */
function createBlock(isWrapped: boolean): Block {
	const containerEl = document.body.createDiv();
	const el = containerEl.createDiv();
	const actionsEl = isWrapped ? containerEl.createDiv('embed-actions') : containerEl;
	return {
		el,
		replaceButton: () => {
			actionsEl.querySelector('.edit-block-button')?.remove();
			return actionsEl.createDiv('edit-block-button');
		},
	};
}

function watch(el: HTMLElement): { lifecycle: OverviewBlockLifecycle; onEdit: ReturnType<typeof vi.fn> } {
	const onEdit = vi.fn();
	const lifecycle = new OverviewBlockLifecycle(el, onEdit);
	lifecycle.load();
	lifecycles.push(lifecycle);
	return { lifecycle, onEdit };
}

/** Changes the block and waits until the plugin has seen it. */
async function change(el: HTMLElement): Promise<void> {
	el.createDiv();
	await new Promise((resolve) => { setImmediate(resolve); });
}

describe.each([
	['in an element of its own', true],
	['right after the block', false],
])('the edit button %s', (_name, isWrapped) => {
	it('opens the settings once, instead of the source, after many changes of the block', async () => {
		const { el, replaceButton } = createBlock(isWrapped);
		const button = replaceButton();
		const showSource = vi.fn();
		button.addEventListener('click', showSource);
		const { onEdit } = watch(el);
		for (let count = 0; count < 50; count++) await change(el);

		const event = new MouseEvent('click', { bubbles: true, cancelable: true });
		button.dispatchEvent(event);

		expect(onEdit).toHaveBeenCalledOnce();
		expect(showSource).not.toHaveBeenCalled();
		expect(event.defaultPrevented).toBe(true);
	});

	it('can be replaced', async () => {
		const { el, replaceButton } = createBlock(isWrapped);
		const oldButton = replaceButton();
		const { onEdit } = watch(el);
		const button = replaceButton();
		await change(el);

		oldButton.click();
		expect(onEdit).not.toHaveBeenCalled();

		button.click();
		expect(onEdit).toHaveBeenCalledOnce();
	});

	it('belongs to the last overview that was drawn for the block', () => {
		const { el, replaceButton } = createBlock(isWrapped);
		const button = replaceButton();
		const old = watch(el);
		const current = watch(el);

		button.click();
		expect(old.onEdit).not.toHaveBeenCalled();
		expect(current.onEdit).toHaveBeenCalledOnce();

		// Obsidian may close the old one only after it has drawn the new one.
		old.lifecycle.unload();
		button.click();
		expect(current.onEdit).toHaveBeenCalledTimes(2);
	});

	it('is left alone after the block is closed', async () => {
		const { el, replaceButton } = createBlock(isWrapped);
		const button = replaceButton();
		const showSource = vi.fn();
		button.addEventListener('click', showSource);

		for (let count = 0; count < 20; count++) {
			const { lifecycle, onEdit } = watch(el);
			lifecycle.unload();
			await change(el);
			button.click();
			expect(onEdit).not.toHaveBeenCalled();
		}

		expect(showSource).toHaveBeenCalledTimes(20);
	});
});

describe('an overview in a callout, which has no edit button', () => {
	it.each([
		['is the last block', false],
		['has another block after it', true],
	])('does not open the settings with a click if it %s', async (_name, hasNeighbor) => {
		const containerEl = document.body.createDiv();
		// A callout has a line break before its first block.
		containerEl.append('\n');
		const el = containerEl.createDiv();
		containerEl.append('\n');
		const neighborEl = hasNeighbor ? containerEl.createDiv() : null;
		const { onEdit } = watch(el);
		await change(el);

		el.click();
		neighborEl?.click();

		expect(onEdit).not.toHaveBeenCalled();
	});
});
