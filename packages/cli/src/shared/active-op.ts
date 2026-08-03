/** Footer label for the active CLI action (`show`, `run show`, …). */
let activeFooterOp = "";

export function setActiveFooterOp(op: string): void {
  activeFooterOp = op;
}

export function getActiveFooterOp(): string {
  return activeFooterOp;
}
