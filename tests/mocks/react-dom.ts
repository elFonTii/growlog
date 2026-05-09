/**
 * Shim for react-dom in the Vitest/jsdom environment.
 *
 * react-dom@18 does not export useFormState / useFormStatus — those are
 * React 19 / Next.js canary features.  This shim re-exports everything from
 * the real react-dom and provides minimal stub implementations so that
 * components that import these hooks can still be rendered in unit tests.
 *
 * The stubs do just enough to make rendering pass:
 *  - useFormState returns [initialState, action]
 *  - useFormStatus returns { pending: false }
 */
export * from "react-dom"

import { useState, useCallback } from "react"

export function useFormState<S, P>(
  action: (prev: S, payload: P) => Promise<S>,
  initialState: S,
): [S, (payload: P) => void] {
  const [state, setState] = useState<S>(initialState)
  const dispatch = useCallback(
    (payload: P) => {
      action(state, payload).then(setState)
    },
    [action, state],
  )
  return [state, dispatch]
}

export function useFormStatus() {
  return { pending: false, data: null, method: null, action: null }
}
