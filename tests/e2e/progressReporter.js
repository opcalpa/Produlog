// Mätare i statusraden medan e2e-sviten kör (Calle 2026-11-06: "sådant här tar
// många minuter … som en %-mätare under en installation").
//
// Skriver <projektrot>/.claude/progress.json efter varje test, samma format som
// ~/.claude-shared/progress.sh, så statusraden ritar "e2e ▰▰▱▱ 84/167 · 2 fel".
// Aldrig i CI (där finns ingen statusrad), och ett skrivfel stoppar aldrig sviten.
import fs from 'node:fs';
import path from 'node:path';

function stamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}${sign}${p(Math.floor(Math.abs(off) / 60))}${p(Math.abs(off) % 60)}`;
}

export default class ProgressReporter {
  constructor() {
    this.file = path.join(process.cwd(), '.claude', 'progress.json');
    this.total = 0;
    this.done = 0;
    this.failed = 0;
    this.off = !!process.env.CI;
  }

  write(now, step = this.done) {
    if (this.off) return;
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file, JSON.stringify({ task: 'e2e', step, total: this.total, now, updated: stamp() }));
    } catch { /* statusraden är en bekvämlighet, aldrig ett skäl att falla */ }
  }

  onBegin(_config, suite) {
    this.total = suite.allTests().length;
    this.write('startar');
  }

  onTestEnd(test, result) {
    // En test som körs om (retries) räknas bara när den är slutgiltig.
    if (result.status !== 'passed' && result.retry < test.retries) return;
    this.done += 1;
    if (result.status === 'failed' || result.status === 'timedOut') this.failed += 1;
    const fel = this.failed ? `${this.failed} fel · ` : '';
    this.write(`${fel}${test.title}`.slice(0, 60));
  }

  onEnd() {
    // step === total + "klart" = raden försvinner. Fel ska synas: då står den
    // kvar, ett steg under totalt (statusraden döljer step >= total).
    if (this.failed) this.write(`klar med ${this.failed} fel`, Math.max(0, this.total - 1));
    else this.write('klart', this.total);
  }
}
