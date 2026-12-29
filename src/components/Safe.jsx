// 그리다 오류가 나도 화면이 하얗게 비지 않게 한다. quiet면 그 부분만 조용히 빼고, 아니면 다시 열라고 알린다
import { Component } from 'react';

export default class Safe extends Component {
  state = { broken: false };

  static getDerivedStateFromError() { return { broken: true }; }

  render() {
    if (!this.state.broken) return this.props.children;
    return this.props.quiet ? null : (
      <main className="oops page-oops" role="alert">
        <h1>화면을 그리지 못했어요.</h1>
        <p>다시 열어도 같으면 잠시 뒤에 와 주세요.</p>
        <div className="btns"><button type="button" className="btn" onClick={() => window.location.reload()}>다시 열기</button><a className="btn ghost" href="/">첫 화면으로</a></div>
      </main>
    );
  }
}
