import { DestroyRef, Injectable, NgZone, Signal, inject, signal } from '@angular/core';

/**
 * Relógio compartilhado da página inteira.
 *
 * Todo cronômetro de lote lê daqui: existe **um único** `setInterval` de 1
 * segundo para a aplicação toda, ligado quando o primeiro assinante aparece e
 * desligado quando o último sai. Um temporizador por card travaria a lista.
 *
 * O intervalo roda com `runOutsideAngular`; só voltamos para dentro da zona
 * quando o segundo realmente vira, para não disparar detecção de mudança à toa.
 */
@Injectable({ providedIn: 'root' })
export class NowService {
  private zone = inject(NgZone);
  private timer: ReturnType<typeof setInterval> | null = null;
  private subscribers = 0;

  /** Milissegundos de "agora", atualizado de segundo em segundo. */
  private readonly value = signal(Date.now());

  /** Sinal somente-leitura de "agora". */
  readonly now = this.value.asReadonly();

  private start() {
    if (this.timer !== null) return;
    this.zone.runOutsideAngular(() => {
      this.timer = setInterval(() => {
        const ms = Date.now();
        // Só entra na zona quando o segundo vira — sem isso a detecção de
        // mudança dispararia a cada tique, mesmo sem nada para redesenhar.
        if (Math.floor(ms / 1000) === Math.floor(this.value() / 1000)) return;
        this.zone.run(() => this.value.set(ms));
      }, 1000);
    });
  }

  private stop() {
    if (this.timer === null) return;
    clearInterval(this.timer);
    this.timer = null;
  }

  /**
   * Liga o relógio enquanto o componente que chamou estiver vivo e devolve o
   * sinal de "agora". Chamar de um contexto de injeção.
   */
  attach(): Signal<number> {
    const destroyRef = inject(DestroyRef);
    this.subscribers++;
    this.value.set(Date.now());
    this.start();
    destroyRef.onDestroy(() => {
      this.subscribers--;
      if (this.subscribers <= 0) {
        this.subscribers = 0;
        this.stop();
      }
    });
    return this.now;
  }
}
