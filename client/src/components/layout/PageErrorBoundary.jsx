import { Component } from 'react'
import { CircleAlert } from 'lucide-react'
import EmptyState from '../ui/EmptyState.jsx'

// If a page fails while drawing itself, show a message with a way out instead of a blank screen.
// Layout gives it the current address as `key`, so moving to another page starts clean.
export default class PageErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error, info) {
    console.error('Page failed to display:', error, info?.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="page">
        <div className="container container-narrow">
          <EmptyState
            icon={CircleAlert}
            title="This page could not be displayed"
            action={<button type="button" className="button button-primary" onClick={() => window.location.reload()}>Reload the page</button>}
          >
            Something went wrong while showing this page. Reload it, or use the menu to go somewhere else. If it keeps happening, make sure the OnCall server is up to date and running.
          </EmptyState>
        </div>
      </main>
    )
  }
}
