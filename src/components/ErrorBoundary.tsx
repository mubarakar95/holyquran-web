"use client";

import { Component, ErrorInfo, ReactNode } from "react";
import Problem from "@/components/glass/Problem";
import Qalam from "@/components/glass/Qalam";
import Sky from "@/components/glass/Sky";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen p-4">
          <Sky aura="orchid" />
          <Problem text={`Something went wrong. ${this.state.error?.message || "Unknown error"}`}>
            <button
              type="button"
              className="chip"
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
            >
              <Qalam name="replay" size={17} />
              Reload page
            </button>
          </Problem>
        </div>
      );
    }

    return this.props.children;
  }
}
