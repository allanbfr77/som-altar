import { removerAparelho } from "../services/aparelhos.js";

export default function Aguardando({ uid, aparelho }) {
  return (
    <main className="tela entrada">
      <h1>{aparelho.nome}</h1>
      <p className="aguardando">Aguardando aprovação do operador</p>
      <p className="ajuda">Peça ao operador da mesa de som para aprovar este aparelho. Depois disso, ele fica liberado de forma permanente.</p>
      <button className="link" onClick={() => removerAparelho?.(uid)}>Cancelar pedido</button>
    </main>
  );
}
