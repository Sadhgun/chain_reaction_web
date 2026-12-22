/**
 * Wrapper around navigator.vibrate, gracefully ignored on unsupported browsers.
 */
export class HapticsEngine {
  public enabled = true;

  private trigger(pattern: number | number[]): void {
    if (!this.enabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore on restricted contexts
      }
    }
  }

  public place(): void {
    this.trigger(10);
  }

  public explode(): void {
    this.trigger(22);
  }

  public win(): void {
    this.trigger([40, 35, 80]);
  }
}
