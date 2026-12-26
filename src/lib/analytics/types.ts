// implement this interface to add a new analytics backend.
export interface AnalyticsProvider {
  name: string;
  load(): void;
  /** Consent withdrawn: send nothing more and remove the cookies, until load() is called again. */
  stop(): void;
  /** Counts the page that is open now. */
  pageview(): void;
  event(name: string, props?: Record<string, unknown>): void;
}
