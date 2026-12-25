import { Component } from 'react';
import type { ReactNode } from 'react';

interface SceneBoundaryProps {
  onFail: () => void;
  children: ReactNode;
}

export default class SceneBoundary extends Component<SceneBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFail();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
