import { Component, type ReactNode } from 'react';

export class Protecao extends Component<{ children: ReactNode }, { erro: boolean }> {
  state = { erro: false };
  static getDerivedStateFromError() { return { erro: true }; }
  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <main className="pagina estreita"><h1>Esta tela não abriu</h1>
        <p>Seus estudos continuam guardados neste aparelho. Volte para a lista e abra o estudo de novo. Se acontecer outra vez, confira as premissas que você mudou por último.</p>
        <button className="botao" onClick={() => { window.location.hash = '/'; window.location.reload(); }}>Voltar para a lista</button></main>
    );
  }
}
