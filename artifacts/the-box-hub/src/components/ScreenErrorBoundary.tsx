import React from 'react';

interface Props { children: React.ReactNode; resetKey?: string; onHome?: () => void; }
interface State { error: Error | null; }

export default class ScreenErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State { return { error }; }

  componentDidUpdate(previous: Props) {
    if (previous.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return <section role="alert" className="mx-auto my-6 max-w-xl rounded-2xl border border-amber-200 bg-white p-6 shadow-sm space-y-4">
      <h2 className="text-xl font-bold">화면을 표시하지 못했어요</h2>
      <p className="text-base text-muted-foreground">다시 불러오거나 다른 메뉴로 이동해 주세요. 이 오류로 학생 정보가 변경되지는 않습니다.</p>
      <div className="flex flex-wrap gap-3">
        <button className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground" onClick={() => this.setState({ error: null })}>다시 표시하기</button>
        {this.props.onHome ? <button className="rounded-xl border px-4 py-3 text-sm font-semibold" onClick={this.props.onHome}>홈으로</button> : <button className="rounded-xl border px-4 py-3 text-sm font-semibold" onClick={() => window.location.reload()}>새로고침</button>}
      </div>
      <details className="text-sm text-muted-foreground"><summary className="cursor-pointer">오류 정보</summary><p className="mt-2 break-words">{String(this.state.error.message || '화면 표시 오류').slice(0, 240)}</p></details>
    </section>;
  }
}
