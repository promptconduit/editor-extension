/** Refreshes on start and then on an interval; subclasses call onChange when their value changes. */
export abstract class PollingController {
  protected onChange: (() => void) | undefined;
  private timer: NodeJS.Timeout | undefined;

  constructor(private readonly intervalMs: number) {}

  abstract refresh(): Promise<void>;

  setOnChange(fn: () => void): void {
    this.onChange = fn;
  }

  start(): void {
    void this.refresh();
    this.timer = setInterval(() => {
      void this.refresh();
    }, this.intervalMs);
  }

  dispose(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }
}
