import { Component, type ReactNode } from 'react'

/**
 * Keeps the product page when the 3D viewer cannot start (WebGL context refused, chunk failed to
 * load): shows the static illustration instead of the route's error screen.
 */
export class ViewerBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
