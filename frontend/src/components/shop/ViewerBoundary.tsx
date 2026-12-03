import { Component, type ReactNode } from 'react'

/**
 * Keeps the page when a 3D canvas cannot start (WebGL context refused, chunk failed to load):
 * renders the fallback (static illustration, or nothing on the home page) instead of the route's
 * error screen.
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
