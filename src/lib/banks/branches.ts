import branches from "./branches.json";

/** Branches of one bank as [code, name] pairs, sorted by name. Server only. */
export function branchesFor(bankCode: string): [string, string][] {
  return ((branches as unknown as Record<string, [string, string][]>)[bankCode] ?? []).slice();
}

export function branchName(bankCode: string, branchCode: string): string | undefined {
  return branchesFor(bankCode).find(([c]) => c === branchCode)?.[1];
}
