// Counts accepted suggestions per local day. No vscode import, so it is unit-testable.
export interface KV {
  get<T>(key: string, defaultValue: T): T;
  update(key: string, value: unknown): PromiseLike<void>;
}

const KEY = 'crystal.budget';

export class Budget {
  constructor(private store: KV, private now: () => Date = () => new Date()) {}

  private today(): string {
    const d = this.now();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  count(): number {
    const saved = this.store.get<{ date: string; count: number } | null>(KEY, null);
    return saved && saved.date === this.today() ? saved.count : 0;
  }

  async recordAccept(): Promise<number> {
    const next = this.count() + 1;
    await this.store.update(KEY, { date: this.today(), count: next });
    return next;
  }

  async reset(): Promise<void> {
    await this.store.update(KEY, { date: this.today(), count: 0 });
  }

  isExhausted(limit: number): boolean {
    return limit > 0 && this.count() >= limit;
  }
}
