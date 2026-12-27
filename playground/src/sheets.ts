/**
 * On a narrow screen the two panels would cover the scene: there they are sheets at the bottom, closed at first,
 * each with a button. Which screens are narrow is in the page's styles.
 */
export class Sheets {
  private readonly buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('#sheets button'));

  constructor() {
    for (const button of this.buttons) {
      button.addEventListener('click', () => this.show(this.isOpen(button) ? null : button));
    }
  }

  close(): void {
    this.show(null);
  }

  private isOpen(button: HTMLButtonElement): boolean {
    return button.getAttribute('aria-expanded') === 'true';
  }

  /** One at a time, so that most of the scene stays in sight. */
  private show(open: HTMLButtonElement | null): void {
    for (const button of this.buttons) {
      button.setAttribute('aria-expanded', String(button === open));
      document.getElementById(button.getAttribute('aria-controls')!)!.classList.toggle('open', button === open);
    }
  }
}
