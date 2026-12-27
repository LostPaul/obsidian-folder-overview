import { RangeSetBuilder, StateEffect, type Text } from '@codemirror/state';
import {
	Decoration,
	ViewPlugin,
	type DecorationSet,
	type EditorView,
	type ViewUpdate,
} from '@codemirror/view';
import type { Plugin } from 'obsidian';

const HIDDEN_CLASS = 'fv-hide-overview';
const ITEM_SELECTOR = '.fv-link-list-item';
const MARKER_SELECTOR = `${ITEM_SELECTOR}, .fv-link-list-start, .fv-link-list-end`;

const setHiddenLines = StateEffect.define<DecorationSet>();
const hiddenLine = Decoration.line({ class: HIDDEN_CLASS });

/** Hides the lines of a hidden link list in the reading view, callouts, embeds and Live Preview. */
export function registerLinkListHiding(plugin: Plugin): void {
	plugin.registerMarkdownPostProcessor(hideRenderedItems);
	plugin.registerEditorExtension(ViewPlugin.fromClass(LinkListHider, {
		decorations: (hider) => hider.decorations,
	}));
}

function hideRenderedItems(el: HTMLElement): void {
	el.querySelectorAll(ITEM_SELECTOR).forEach((marker) => {
		let parent = marker.parentElement;
		while (parent && el.contains(parent)) {
			if (parent.matches('li, .el-ul')) parent.classList.add(HIDDEN_CLASS);
			parent = parent.parentElement;
		}
	});
}

/**
 * Obsidian draws a marker as an element only in Live Preview, and as text while the line is
 * being edited. So this reads the drawn lines instead of the text, and hides those with a marker.
 */
class LinkListHider {
	decorations: DecorationSet = Decoration.none;

	constructor(view: EditorView) {
		this.checkDrawnLines(view);
	}

	update(update: ViewUpdate): void {
		this.decorations = this.decorations.map(update.changes);
		for (const transaction of update.transactions) {
			for (const effect of transaction.effects) {
				if (effect.is(setHiddenLines)) this.decorations = effect.value;
			}
		}
		this.checkDrawnLines(update.view);
	}

	private checkDrawnLines(view: EditorView): void {
		view.requestMeasure({
			key: this,
			read: () => ({ doc: view.state.doc, lineStarts: getMarkedLineStarts(view) }),
			write: ({ doc, lineStarts }) => {
				if (this.isHidden(lineStarts)) return;
				// The editor cannot be updated during a measure. A microtask still runs before the paint.
				queueMicrotask(() => this.hideLines(view, doc, lineStarts));
			},
		});
	}

	private isHidden(lineStarts: number[]): boolean {
		const hidden: number[] = [];
		for (const cursor = this.decorations.iter(); cursor.value; cursor.next()) {
			hidden.push(cursor.from);
		}
		return hidden.length === lineStarts.length
			&& hidden.every((from, index) => from === lineStarts[index]);
	}

	private hideLines(view: EditorView, doc: Text, lineStarts: number[]): void {
		// A later change has requested a check of its own.
		if (view.state.doc !== doc) return;

		const builder = new RangeSetBuilder<Decoration>();
		lineStarts.forEach((from) => builder.add(from, from, hiddenLine));
		view.dispatch({ effects: setHiddenLines.of(builder.finish()) });
	}
}

function getMarkedLineStarts(view: EditorView): number[] {
	const lineStarts = new Set<number>();
	view.contentDOM.querySelectorAll(MARKER_SELECTOR).forEach((marker) => {
		const line = marker.closest('.cm-line');
		if (line?.parentElement !== view.contentDOM) return;
		// The list of an embedded note says nothing about the line that embeds the note.
		const embed = marker.closest('.internal-embed');
		if (embed && line.contains(embed)) return;
		lineStarts.add(view.state.doc.lineAt(view.posAtDOM(line)).from);
	});
	return [...lineStarts].sort((a, b) => a - b);
}
