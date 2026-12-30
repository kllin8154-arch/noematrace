import type { TraceStep } from '../types/schema'

export function orderedSteps(steps: TraceStep[]): TraceStep[] {
  return [...steps].sort((left, right) => left.order - right.order)
}

export function stepTokenTotal(step: TraceStep): number {
  return step.tokens?.total ?? (step.tokens?.input ?? 0) + (step.tokens?.output ?? 0)
}

export function stepCostTotal(step: TraceStep): number {
  return step.costUsd?.total ?? (step.costUsd?.input ?? 0) + (step.costUsd?.output ?? 0)
}
