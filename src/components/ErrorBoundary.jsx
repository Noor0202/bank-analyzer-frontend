// bank-analyzer-frontend/src/components/ErrorBoundary.jsx

import React from 'react'
import ErrorPage from './ErrorPage'

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { 
      hasError: false, 
      error: null,
      errorInfo: null 
    }
  }

  /**
   * Static lifecycle method to update state when an error is thrown.
   * This triggers the fallback UI rendering.
   */
  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  /**
   * Lifecycle method to log error details.
   * Useful for sending logs to services like Sentry, LogRocket, etc.
   */
  componentDidCatch(error, errorInfo) {
    console.group('[ErrorBoundary] Critical UI Error Caught')
    console.error('Error Message:', error.message)
    console.error('Component Stack:', errorInfo.componentStack)
    console.groupEnd()

    this.setState({ errorInfo })
  }

  /**
   * Handler to reset the error state and attempt to re-render children.
   * passed to the ErrorPage's "Try Again" button.
   */
  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null })
    
    // Allow parent components to perform cleanup if needed
    if (this.props.onReset) {
      this.props.onReset()
    }
  }

  render() {
    if (this.state.hasError) {
      // Load the standardized ErrorPage component
      return (
        <ErrorPage 
          error={this.state.error} 
          resetErrorBoundary={this.handleReset} 
        />
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary