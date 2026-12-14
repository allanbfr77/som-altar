import { useEffect, useRef, useState } from "react";
import { garantirLogin } from "./firebase.js";
import { ouvirAparelho, iniciarHeartbeat } from "./services/aparelhos.js";
import Entrada from "./pages/Entrada.jsx";
import Aguardando from "./pages/Aguardando.jsx";
import Ministrante from "./pages/Ministrante.jsx";
import Operador from "./pages/Operador.jsx";

export default function App() {
  const [uid, setUid] = useState(null);
  const [aparelho, setAparelho] = useState(undefined); // undefined = carregando
  const [erro, setErro] = useState(false);
  const [erroEntrada, setErroEntrada] = useState("");

  useEffect(() => {
    garantirLogin().then(setUid).catch(() => setErro(true));
  }, []);

  useEffect(() => {
    if (!uid) return;
    return ouvirAparelho(uid, setAparelho);
  }, [uid]);

  const aprovado = aparelho?.status === "aprovado";
  // "Confirmando acesso…" só vale até o servidor confirmar a aprovação. Depois,
  // escritas pendentes rotineiras (heartbeat a cada 20 s) não podem desmontar a
  // tela, senão ela perde o estado (aba aberta, painel, etc.).
  const confirmado = useRef(false);
  if (!aprovado) confirmado.current = false;
  else if (!aparelho.pendenteEscrita) confirmado.current = true;
  useEffect(() => {
    if (!uid || !aparelho) return;
    return iniciarHeartbeat(uid);
  }, [uid, aprovado, !!aparelho]); // eslint-disable-line react-hooks/exhaustive-deps

  if (erro) return <main className="tela centro">Sem conexão. Abra de novo quando houver internet.</main>;
  if (aparelho === undefined) return <main className="tela centro">Carregando…</main>;
  if (aparelho === null) return <Entrada erroGlobal={erroEntrada} onErro={setErroEntrada} />;
  if (!aprovado) return <Aguardando uid={uid} aparelho={aparelho} />;
  if (aparelho.pendenteEscrita && !confirmado.current) return <main className="tela centro">Confirmando acesso…</main>;
  if (aparelho.papel === "operador") return <Operador uid={uid} aparelho={aparelho} />;
  return <Ministrante uid={uid} aparelho={aparelho} />;
}
