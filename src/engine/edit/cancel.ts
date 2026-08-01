export function isPromptCancel(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    error.name === "ExitPromptError" ||
    /force closed|User force closed|canceled|cancelled/i.test(error.message)
  );
}
