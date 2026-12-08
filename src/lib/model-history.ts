/**
 * Deshacer y rehacer el modelo entero: cada cambio guarda **una foto** del
 * modelo (las filas son datos planos, así que la foto es barata y exacta).
 *
 * Generaliza lo que ya hacían el reset y los ejemplos —devolver lo anterior
 * para un «Deshacer»— a cualquier cambio: una celda, una fila borrada, un nudo
 * arrastrado.
 *
 * Los cambios muy seguidos se juntan en uno (`mergeWindowMs`): arrastrar un nudo
 * produce un cambio por cuadro, y deshacer tiene que devolverlo a donde
 * estaba, no un píxel atrás.
 */
export class ModelHistory<M> {
  private past: M[] = [];
  private future: M[] = [];
  private current: M | undefined;
  private lastAt = -Infinity;
  /** El próximo `record` es la foto que puso un deshacer/rehacer: no es un cambio nuevo. */
  private applying = false;
  private listeners = new Set<() => void>();
  private snapshot = { canUndo: false, canRedo: false };

  constructor(
    private readonly limit = 100,
    private readonly mergeWindowMs = 500,
  ) {}

  record(model: M, now = Date.now()) {
    if (this.applying) {
      this.applying = false;
      this.current = model;
      return;
    }
    if (this.current === undefined) {
      this.current = model;
      return;
    }
    if (model === this.current) return;
    if (now - this.lastAt > this.mergeWindowMs) {
      this.past.push(this.current);
      if (this.past.length > this.limit) this.past.shift();
    }
    this.future = [];
    this.current = model;
    this.lastAt = now;
    this.emit();
  }

  undo(): M | null {
    const previous = this.past.pop();
    if (previous === undefined || this.current === undefined) return null;
    this.future.push(this.current);
    return this.apply(previous);
  }

  redo(): M | null {
    const next = this.future.pop();
    if (next === undefined || this.current === undefined) return null;
    this.past.push(this.current);
    return this.apply(next);
  }

  private apply(model: M): M {
    this.current = model;
    this.applying = true;
    this.lastAt = -Infinity;
    this.emit();
    return model;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Para `useSyncExternalStore`: el mismo objeto mientras no cambie. */
  getSnapshot = () => this.snapshot;

  private emit() {
    const canUndo = this.past.length > 0;
    const canRedo = this.future.length > 0;
    if (canUndo !== this.snapshot.canUndo || canRedo !== this.snapshot.canRedo) this.snapshot = { canUndo, canRedo };
    this.listeners.forEach((l) => l());
  }
}
