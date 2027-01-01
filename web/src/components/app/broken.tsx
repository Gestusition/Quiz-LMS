import { Component, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';

/** Stands in for a page that broke, so that nobody looks at an empty screen. Another page (`at`) gets a new try. */
export class Broken extends Component<{ at?: string; children: ReactNode }, { broken: boolean; at?: string }> {
  override state = { broken: false, at: this.props.at };

  static getDerivedStateFromError() {
    return { broken: true };
  }
  static getDerivedStateFromProps(props: { at?: string }, state: { at?: string }) {
    return props.at === state.at ? null : { broken: false, at: props.at };
  }

  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div
        role="alert"
        className="grid h-full min-h-[50dvh] flex-1 place-content-center justify-items-center px-6 text-center"
      >
        <p className="font-medium">This page broke</p>
        <p className="mt-1 max-w-sm text-muted-foreground">
          What you saved is safe. Load it again, and tell your administrator if it stays like this.
        </p>
        <Button className="mt-4" onClick={() => location.reload()}>
          Load it again
        </Button>
      </div>
    );
  }
}
