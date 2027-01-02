import { expect, it, vi } from 'vitest';
import type { MarkdownPostProcessor } from 'obsidian';
import { registerLinkListHiding } from '../../src/utils/LinkListHiding';
import { createGarden } from './createOverview';

const MARKER = '<span class="fv-link-list-item"></span>';
const LINKS = `<li>A ${MARKER}</li><li>B ${MARKER}</li>`;
const NESTED_LINKS = `<li>Folder ${MARKER}<ul><li>A ${MARKER}</li></ul></li><li>B ${MARKER}</li>`;

/** Runs what the plugin does with a part of a note in the reading view. */
function render(el: HTMLElement): HTMLElement {
	const plugin = createGarden({});
	const register = vi.spyOn(plugin, 'registerMarkdownPostProcessor');
	registerLinkListHiding(plugin);
	const process: MarkdownPostProcessor = register.mock.calls[0][0];
	void process(el, undefined as never);
	return el;
}

/** In the reading view each list is a section of its own. */
function createSection(items: string): HTMLElement {
	const el = createDiv('el-ul');
	el.innerHTML = `<ul>${items}</ul>`;
	return el;
}

/** The items that are not hidden, without the items in them. */
function getShownItems(el: HTMLElement): string[] {
	return [...el.querySelectorAll('li')]
		.filter((item) => !item.closest('.fv-hide-overview'))
		.map((item) => item.firstChild!.textContent!.trim());
}

const isHidden = (el: Element): boolean => el.classList.contains('fv-hide-overview');

it.each([
	['a link list', LINKS],
	['a nested link list', NESTED_LINKS],
	['a link list with an item of the user under its last link', `<li>A ${MARKER}<ul><li>mine</li></ul></li>`],
])('hides the whole section of %s', (_name, items) => {
	const section = render(createSection(items));

	expect(getShownItems(section)).toEqual([]);
	expect(isHidden(section)).toBe(true);
});

it.each([
	['after a link list', `${LINKS}<li>mine</li>`, ['mine']],
	['before a link list', `<li>mine</li>${LINKS}`, ['mine']],
	['with items of its own after a nested link list', `${NESTED_LINKS}<li>mine<ul><li>deep</li></ul></li>`, ['mine', 'deep']],
])('shows a list %s', (_name, items, shown) => {
	const section = render(createSection(items));

	expect(getShownItems(section)).toEqual(shown);
	expect(isHidden(section)).toBe(false);
});

it('hides only the sections of link lists in a callout', () => {
	const callout = createDiv('callout');
	callout.append(createSection(LINKS), createSection('<li>mine</li>'));

	render(callout);

	expect([...callout.children].map(isHidden)).toEqual([true, false]);
	expect(getShownItems(callout)).toEqual(['mine']);
	expect(isHidden(callout)).toBe(false);
});

it('leaves a list alone that embeds a note with a link list', () => {
	const list = createSection('<li>mine<div class="internal-embed"></div></li>');
	const embed = list.querySelector('.internal-embed')!;
	const embedded = createSection(LINKS);
	embed.append(embedded);

	// Obsidian runs this for the embedded note on its own.
	render(embedded);

	expect(isHidden(embedded)).toBe(true);
	expect(getShownItems(list)).toEqual(['mine']);
	expect(isHidden(list)).toBe(false);
});

it('leaves a section without items alone', () => {
	const section = render(createDiv('el-ul'));

	expect(isHidden(section)).toBe(false);
});
