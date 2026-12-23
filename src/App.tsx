import { useEffect, useRef, useState } from 'react';
import { ir, useProjetos, useRota } from './dados';
import { useAtualizacao } from './pwa';
import { NOTAS } from './versao';
import { Ajuda } from './telas/Ajuda';
import { Ferramenta } from './telas/Ferramenta';
import { Inicio } from './telas/Inicio';
import { Metodo } from './telas/Metodo';
import { Sala } from './telas/Sala';

function Novidades() {
  const ref = useRef<HTMLDialogElement>(null);
  const [abrir] = useState(() => {
    try {
      const vista = localStorage.getItem('viabilidade:versao');
      localStorage.setItem('viabilidade:versao', NOTAS.versao);
      return vista !== null && vista !== NOTAS.versao; // quem chega agora não precisa de novidade
    } catch { return false; }
  });
  useEffect(() => { if (abrir) ref.current?.showModal(); }, [abrir]);
  return (
    <dialog ref={ref} aria-labelledby="nov"><h2 id="nov">O que você pode fazer agora</h2>
      <ul>{NOTAS.itens.map((i) => <li key={i}>{i}</li>)}</ul>
      <form method="dialog"><button className="botao">Entendi</button></form></dialog>
  );
}

export function App() {
  const dados = useProjetos();
  const { tela, id, aba } = useRota();
  const atualizar = useAtualizacao();
  const projeto = tela === 'estudo' ? dados.lista.find((p) => p.id === id) : undefined;
  useEffect(() => { document.title = projeto ? `${projeto.nome} | Viabilidade` : 'Viabilidade Expert Pro'; }, [projeto]);
  return (
    <>
      <a className="pular" href="#conteudo" onClick={(e) => { e.preventDefault(); document.getElementById('conteudo')?.focus(); }}>Ir para o conteúdo</a>
      <header className="topo">
        <button className="marca" onClick={() => ir('')}>Viabilidade</button>
        <nav aria-label="Geral"><button onClick={() => ir('')}>Estudos</button><button onClick={() => ir('metodo')}>Cálculo</button><button onClick={() => ir('ajuda')}>Ajuda</button></nav>
      </header>
      {atualizar && <div className="aviso" role="status"><p>Há uma versão nova pronta.</p><button className="botao" onClick={atualizar}>Atualizar agora</button></div>}
      {dados.falhou && <div className="aviso erro" role="alert"><p>Este navegador não está guardando os estudos. Saia da janela anônima ou libere espaço no aparelho, e baixe uma cópia na tela Ajuda antes de fechar.</p></div>}
      <div id="conteudo" tabIndex={-1}>
        {tela === 'metodo' ? <Metodo /> : tela === 'ajuda' ? <Ajuda dados={dados} />
          : tela === 'estudo' && !projeto ? <main className="pagina estreita"><h1>Estudo não encontrado</h1><p>Ele foi excluído ou está guardado em outro aparelho.</p><button className="botao" onClick={() => ir('')}>Ver meus estudos</button></main>
          : projeto && 'p' in projeto ? <Sala key={projeto.id} proj={projeto} salvar={dados.salvar} aba={aba} />
          : projeto ? <Ferramenta key={projeto.id} proj={projeto} salvar={dados.salvar} />
          : <Inicio dados={dados} />}
      </div>
      <Novidades />
    </>
  );
}
