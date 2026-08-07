/** Footer label for the active CLI action (`view`, `run view`, …). */
let activeFooterOp = "";

export function setActiveFooterOp(op: string): void {
  activeFooterOp = op;
}

export function getActiveFooterOp(): string {
  return activeFooterOp;
}
