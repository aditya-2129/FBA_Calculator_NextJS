import { bindHeaderInputs } from "./InputPanel";
import type { CalculatorInputs } from "@/domain/types";
import type { calculate } from "@/domain/calculator";

export function AppHeader({ inputs, result }: { inputs: CalculatorInputs; result: ReturnType<typeof calculate> }) {
  return <div className="contents">{bindHeaderInputs(inputs, result)}</div>;
}


