import { Injectable, signal } from '@angular/core';

/** Signal-based store mirroring GreetingBean (@ViewScoped). */
@Injectable()
export class GreetingStore {
  readonly name = signal('');
  readonly message = signal('');
  readonly technologies = ['Java 8', 'JSF 2.2', 'Facelets'];

  greet(): void {
    const raw = this.name();
    const who = raw.trim() === '' ? 'World' : raw.trim();
    this.message.set(`Hello, ${who}! (${isoLocalDateTime()})`);
  }
}

/** java.time.format.DateTimeFormatter.ISO_LOCAL_DATE_TIME — local time, no zone. */
function isoLocalDateTime(): string {
  const d = new Date();
  const p = (n: number, len = 2) => n.toString().padStart(len, '0');
  return (
    `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` +
    `T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
  );
}
