import { MarkdownRenderChild } from 'obsidian';

// Share ownership across reprocessing of the same edit button, retaining one handler.
const editHandlers = new WeakMap<Element, EventListener>();

/** Finds the edit button that Live Preview puts right after a code block. A callout has none. */
function findEditButton(el: HTMLElement): Element | null {
	const next = el.nextElementSibling;
	if (!next || next.matches('.edit-block-button')) return next;
	return next.querySelector(':scope > .edit-block-button');
}

export class OverviewBlockLifecycle extends MarkdownRenderChild {
	disposed = false;

	constructor(el: HTMLElement, onEdit: () => void) {
		super(el);
		let editButton: Element | null | undefined;
		const onClick: EventListener = (event): void => {
			event.stopImmediatePropagation();
			event.preventDefault();
			event.stopPropagation();
			onEdit();
		};
		const unbind = (): void => {
			if (!editButton) return;
			editButton.removeEventListener('click', onClick, true);
			if (editHandlers.get(editButton) === onClick) editHandlers.delete(editButton);
		};
		const bind = (): void => {
			if (this.disposed) return;
			const nextButton = findEditButton(el);
			if (nextButton === editButton) return;
			unbind();
			editButton = nextButton;
			if (!editButton) return;
			const previous = editHandlers.get(editButton);
			if (previous) editButton.removeEventListener('click', previous, true);
			editHandlers.set(editButton, onClick);
			editButton.addEventListener('click', onClick, { capture: true });
		};
		const observer = new MutationObserver(bind);
		this.register(() => {
			this.disposed = true;
			observer.disconnect();
			unbind();
			editButton = undefined;
		});
		observer.observe(el, { childList: true, subtree: true });
		bind();
	}
}
