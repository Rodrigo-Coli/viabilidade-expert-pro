import { useRef, useState } from 'react';
import { baixar, sanear, type useProjetos } from '../dados';
import { hoje } from '../motor/modelos';
import type { Projeto } from '../motor/tipos';
import { useInstalar } from '../pwa';
import { NOTAS } from '../versao';

export function Ajuda({ dados }: { dados: ReturnType<typeof useProjetos> }) {
  const { instalado, instalar } = useInstalar();
  const ref = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ t: string; erro: boolean } | null>(null);
  const restaurar = async (f: File | undefined) => {
    if (!f) return;
    try {
      const j: unknown = JSON.parse(await f.text());
      const l = (Array.isArray(j) ? j : []).map(sanear).filter((x): x is Projeto => x !== null);
      if (!l.length) throw new Error();
      dados.juntar(l);
      setMsg({ t: `${l.length} ${l.length === 1 ? 'estudo incluído' : 'estudos incluídos'}. Os que já estavam aqui continuam.`, erro: false });
    } catch { setMsg({ t: 'Este arquivo não é uma cópia do app. Escolha o arquivo .json que você baixou aqui.', erro: true }); }
    if (ref.current) ref.current.value = '';
  };
  return (
    <main className="pagina estreita texto">
      <h1>Ajuda</h1>
      <h2>Onde ficam os estudos</h2>
      <p>Só neste aparelho e neste navegador. Ninguém mais vê, e nada é enviado pela internet. Se você limpar os dados do navegador, eles somem: baixe uma cópia de vez em quando.</p>
      <div className="botoes"><button className="botao" onClick={() => baixar(`viabilidade-copia-${hoje()}.json`, JSON.stringify(dados.lista), 'application/json')}>Baixar cópia de tudo</button><button className="botao claro" onClick={() => ref.current?.click()}>Restaurar uma cópia</button></div>
      <input ref={ref} type="file" accept=".json,application/json" hidden onChange={(e) => void restaurar(e.target.files?.[0])} />
      {msg && <div className={msg.erro ? 'aviso erro' : 'aviso'} role={msg.erro ? 'alert' : 'status'}><p>{msg.t}</p></div>}
      <p>Para usar em outro aparelho, baixe a cópia, envie o arquivo para lá e toque em Restaurar uma cópia.</p>
      <h2>Instalar o app</h2>
      {instalado ? <p>O app já está instalado neste aparelho.</p> : <>
        {instalar && <button className="botao" onClick={instalar}>Instalar o app</button>}
        <p>Instalado, ele abre pelo ícone e funciona sem internet.</p>
        <h3>Android, no Chrome</h3><ol><li>Toque nos três pontinhos, no canto de cima.</li><li>Toque em Adicionar à tela inicial.</li><li>Toque em Instalar.</li></ol>
        <h3>iPhone, no Safari</h3><ol><li>Toque no botão Compartilhar, o quadrado com a seta para cima.</li><li>Role e toque em Adicionar à Tela de Início.</li><li>Toque em Adicionar.</li></ol>
        <h3>Computador, no Chrome ou Edge</h3><ol><li>Clique no ícone de instalar, no fim da barra de endereço.</li><li>Clique em Instalar.</li></ol></>}
      <h2>Importar o BP</h2>
      <ol><li>Salve o BP no Excel, em formato .xlsx.</li><li>Na tela Estudos, toque em Importar BP do Excel.</li><li>Confira se a conta bate e abra o estudo.</li></ol>
      <p>A planilha precisa ter as abas Premissas, Premissas Vendas e Fluxo Sala de Vendas.</p>
      <h2>Palavras do dia a dia</h2>
      <dl className="palavras"><dt>IP</dt><dd>Parte do público que senta à mesa.</dd><dt>Eficiência</dt><dd>De cada 100 casais atendidos, quantos compram.</dd><dt>VPG</dt><dd>VGV dividido pelos casais atendidos.</dd><dt>Folga</dt><dd>Quanto o movimento pode cair antes do prejuízo.</dd></dl>
      <p className="dica">Versão {NOTAS.versao}</p>
    </main>
  );
}
