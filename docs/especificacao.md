# Som do Palco: especificação funcional e técnica

**Versão:** 1.0 · **Data:** 13/12/2026
**Status:** ✅ aprovada em 13/12/2026.

---

## 1. Intenção e motivação

Hoje o ministrante de louvor pede ajustes de som ao operador da mesa por **sinais com a mão** e, raramente, falando no microfone. Isso falha por dois motivos:

1. **Atenção:** o operador nem sempre está olhando para o palco.
2. **Clareza:** o sinal não deixa claro qual microfone nem qual ajuste.

O sistema substitui o sinal por um **pedido estruturado** (fonte + ação + intensidade), enviado pelo celular do ministrante. Do lado do operador, o pedido gera um **alerta visual** que chama a atenção mesmo quando ele não está olhando. O ministrante recebe a confirmação de que o ajuste **foi feito**.

### Metas
- O pedido chega ao operador em menos de 1 s, com 2 toques do ministrante.
- O operador identifica a fonte do pedido de relance, sem ler texto.
- O ministrante sabe quando o ajuste foi feito.
- Montagem do culto em menos de 1 minuto, aproveitando a escala existente.

### Não-metas
- Controlar a mesa de som, que é analógica e não tem integração.
- Pedidos vindos de back vocals, músicos ou pastor (só o ministrante envia).
- Chat livre ou mensagens de texto.
- Publicação em lojas de apps.

### Anti-metas (falhas, mesmo que o sistema "funcione")
- Um pedido atrasado ser executado fora de hora, por exemplo um "volume +" chegando 3 minutos depois.
- O operador marcar FEITO no pedido errado porque a tela se mexeu.
- Qualquer pessoa com o link conseguir enviar pedidos.
- Pôr em risco a cota gratuita do Firebase do site de escalas.

---

## 2. Contexto da operação

| Item | Realidade |
|---|---|
| Mesa | Analógica |
| Operador | Celular num suporte ao lado da mesa, **sem fone de ouvido** |
| Ministrante | Celular próprio apoiado no púlpito, à frente dele |
| Rede | Wi-Fi da igreja, estável, com senha restrita à equipe |
| Retornos | 4 caixas em 2 mixagens: **Retorno Pastor** e **Retorno Músicos** |
| Escala | Site próprio (`escala-igreja`): React + Vite + Firebase, GitHub Pages |

### Fontes de som

**Vozes (6 microfones)**

| Microfone | Uso padrão | Vaga da escala |
|---|---|---|
| 🟢 Sem fio verde | Ministrante | MINISTRANTE |
| 🔴 Sem fio vermelho | Pastor (raramente cantor) | (nenhuma) |
| 🟢 Com fio verde | Back vocal | BVOCAL 1 |
| 🔴 Com fio vermelho | Back vocal | BVOCAL 2 |
| 🟡 Com fio amarelo | Back vocal | BVOCAL 3 |
| 🔵 Com fio azul | Back vocal | BVOCAL 4 |

A ligação entre vaga e microfone é configurável. A tabela acima é o padrão.

**Instrumentos:** TECLADO e BAIXO/VIOLÃO (um canal só). A lista é editável. A bateria fica fora porque não passa pela mesa.

**Geral:** MICROFONIA, PA + e PA − (PA é o som para a congregação).

---

## 3. Usuários e papéis

| Papel | Quem | Aparelho | O que faz |
|---|---|---|---|
| **Ministrante** | O ministrante escalado no culto | Celular próprio | Envia pedidos |
| **Operador** | Quem está na MESA DE SOM | Celular no suporte | Prepara o culto, recebe pedidos, marca FEITO, aprova aparelhos, configura |

Ninguém usa senha neste sistema. O acesso é controlado pela **aprovação do aparelho** (seção 6).

---

## 4. Funcionalidades

### 4.1 Pedido

Um pedido tem:
- **Fonte:** um microfone, um instrumento ou GERAL.
- **Ação:** `VOLUME +`, `VOLUME −`, `RETORNO +`, `RETORNO −`, `PA +`, `PA −` ou `MICROFONIA`.
- **Intensidade:** de 1 a 3 (exibida como `+`, `++`, `+++`).
- **Destino do retorno:** em pedidos de RETORNO, sempre **a mixagem ligada ao microfone do ministrante** ("quero ouvir mais X *aqui*").
- **Remetente**, **hora de envio** e **status**.

**Status:** `pendente` → `feito`, ou `pendente` → `expirado`, ou `pendente` → `anulado`.

**Regras:**
1. **Um pedido ativo por fonte e tipo de ação.** O VOLUME e o RETORNO da mesma fonte são independentes.
2. **Repetir a mesma ação** enquanto ela está pendente sobe a intensidade (até 3) e reinicia o alerta.
3. **Tocar no sentido oposto** enquanto há um pedido pendente baixa a intensidade em 1. Se chegar a 0, o pedido é anulado.
4. **Expiração:** um pedido pendente há mais de **2 minutos** vira `expirado`. Ele aparece apagado para o operador e some depois de mais 1 minuto.
5. **MICROFONIA** sai com **1 toque** e gera um alerta especial.

### 4.2 Tela do ministrante

**Layout escolhido: cartões coloridos + painel (2 toques).**

```
┌──────────────────────────────────┐
│ ● Conectado   Operador: ALAN ●   │
│ [ VOZES ] [ INSTRUMENTOS ] [GERAL]│
├──────────────────────────────────┤
│ ┌────────┐ ┌────────┐            │
│ │ CRIS ★ │ │ ROSE   │  (cor do   │
│ │S/F verd│ │Fio verd│  microfone)│
│ └────────┘ └────────┘            │
│ ┌────────┐ ┌────────┐            │
│ │ ZEMA   │ │ MIRIAN │            │
│ └────────┘ └────────┘            │
│ ┌────────┐ ┌────────┐            │
│ │  —     │ │ Pastor │            │
│ └────────┘ └────────┘            │
├──────────────────────────────────┤
│ ROSE · Fio verde                 │
│ [ VOLUME + ] [ VOLUME − ]        │
│ [ RETORNO +] [ RETORNO −]        │
└──────────────────────────────────┘
```

- **1º toque:** o cartão da fonte. **2º toque:** a ação no painel, com botões grandes.
- O painel da última fonte usada **fica aberto por 5 s**, então ajustes seguidos na mesma fonte saem com 1 toque.
- A aba **GERAL** tem o botão MICROFONIA, grande e vermelho, com 1 toque, e PA +/−.
- **Retorno visual de cada pedido**, no próprio cartão e no painel: `Enviado…` → `✓ Feito`, que some depois de 3 s, ou `Expirou`.
- **Indicadores fixos:** a conexão do próprio aparelho e se o operador está online.
- **Sem conexão:** os botões ficam cinza com a mensagem "Sem conexão. Use sinal com a mão." O pedido **não** fica na fila para envio posterior.
- **Operador offline:** aparece o aviso "Operador offline", mas o envio é permitido, porque o pedido pode chegar se o operador voltar em menos de 2 minutos.
- A tela fica sempre acesa enquanto o módulo está aberto.
- O ★ marca o microfone do próprio ministrante.

### 4.3 Tela do operador: durante o culto

**Layout escolhido: mapa fixo do palco.**

```
┌──────────────────────────────────────┐
│ ● Ministrante: CRIS (online)  Dom 13/12 Noite │
│ ┌──────┐ ┌──────┐ ┌──────┐           │
│ │ CRIS │ │ ROSE │ │ ZEMA │           │
│ │      │ │RET+++│ │      │  ← acesa  │
│ │      │ │→Pastor│ │     │           │
│ │      │ │há 5 s│ │      │           │
│ └──────┘ └──────┘ └──────┘           │
│ ┌──────┐ ┌──────┐ ┌──────┐           │
│ │MIRIAN│ │  —   │ │Pastor│           │
│ └──────┘ └──────┘ └──────┘           │
│ INSTRUMENTOS        GERAL            │
│ ┌──────┐ ┌──────┐   ┌──────┐         │
│ │TECLAD│ │BX/VIO│   │  PA  │         │
│ └──────┘ └──────┘   └──────┘         │
└──────────────────────────────────────┘
```

- **Um cartão por fonte, em posição fixa.** A ordem é configurável, para seguir os canais da mesa.
- Sem pedido, o cartão fica **apagado**. Com pedido pendente, fica **aceso** na cor da fonte, com a ação, a intensidade, o destino do retorno e o tempo.
- **Alerta:** quando chega um pedido novo, a tela inteira pisca por **3 s**, e depois o cartão continua aceso com contorno forte.
- **Pedido acumulado:** a repetição (+ → +++) dispara o alerta de novo.
- **Mais de um pedido aceso:** o mais antigo ganha um contorno pulsante.
- **Um toque no cartão aceso = FEITO.** Se o cartão tiver VOLUME e RETORNO pendentes ao mesmo tempo, o toque abre duas metades grandes para escolher qual marcar.
- **MICROFONIA:** a tela inteira pisca em vermelho e branco **até o operador tocar**.
- **Vibração:** acompanha o alerta quando o aparelho suporta (Android). No iOS, o navegador não permite vibrar, então lá o alerta é só visual.
- **Indicadores:** conexão própria e ministrante online.
- A tela fica sempre acesa.

### 4.4 Tela do operador: preparar culto

1. O sistema identifica o **culto atual** pela data e hora: domingo manhã (08–12h), domingo noite (18–22h), quarta (19–22h) ou um culto extra cadastrado. Se não houver culto no momento, mostra o próximo, e o operador pode escolher outro.
2. O sistema lê a **escala do Louvor** daquele culto no projeto de escalas (leitura única) e monta a sugestão: Ministrante → S/F verde, BV1–4 → microfones com fio, S/F vermelho → "Pastor".
3. O operador corrige o que precisar: trocar o nome de um microfone, deixar um microfone vazio ou digitar um nome que não está na escala.
4. O operador toca em **Iniciar culto**. A sessão fica ativa e o ministrante passa a ver o palco montado.
5. Pelo menu, ele pode **encerrar o culto**. A sessão também se encerra sozinha 1 h depois do horário de fim do culto.

Se a escala não puder ser lida (sem conexão ou erro), o operador monta tudo manualmente a partir da última configuração usada.

### 4.5 Aparelhos e configuração (operador)

- **Aparelhos:** lista com nome, papel, data da aprovação e botões **Aprovar** e **Remover**. Os pedidos de aprovação aparecem com destaque.
- **Microfones:** nome, cor, mixagem de retorno (Pastor ou Músicos) e vaga padrão da escala.
- **Instrumentos:** adicionar, renomear, remover e reordenar.
- **Ordem do mapa:** arrastar os cartões.
- **Histórico:** os pedidos do último culto, só para consulta (sem relatórios na v1).

---

## 5. Fluxos

### 5.1 Primeiro acesso do ministrante
1. Ele abre o link e instala o app na tela inicial (o sistema mostra como fazer isso no Android e no iOS).
2. Escolhe o papel **Ministrante** e digita o próprio nome. A lista de pessoas do site de escalas está no código, não no banco, então não dá para oferecer uma lista para tocar.
3. A tela mostra "Aguardando aprovação do operador".
4. O operador aprova e pode corrigir o nome nesse momento. O aparelho fica liberado de forma permanente.
5. **Qualquer aparelho de ministrante aprovado** pode enviar pedidos no culto ativo, o que cobre ministrantes substitutos. O operador vê o nome de quem enviou em cada pedido.

### 5.2 Primeiro acesso do operador
1. Ele abre o link e escolhe o papel **Operador**.
2. Como ainda não existe nenhum operador aprovado, **o primeiro operador se ativa com um código de ativação** definido na configuração do projeto. Os próximos operadores são aprovados por um operador que já esteja ativo.

### 5.3 Domingo, do início ao fim
1. **Passagem de som:** o operador abre o app, revisa "Preparar culto" e toca em **Iniciar culto**.
2. O ministrante abre o app, que mostra o palco do culto atual, e deixa o celular no púlpito.
3. **Durante o louvor:** o ministrante toca em ROSE e depois em RETORNO +. A tela do operador pisca e o cartão da ROSE acende ("RET + → Pastor"). O operador ajusta a mesa e toca no cartão. O ministrante vê ✓ Feito.
4. **Microfonia:** o ministrante toca em GERAL e depois em MICROFONIA. A tela do operador fica piscando em vermelho e branco até ele tocar.
5. **Fim:** o operador encerra o culto, ou a sessão expira sozinha.

### 5.4 Queda de conexão
| Situação | Ministrante | Operador |
|---|---|---|
| O ministrante perde a conexão | Botões cinza com "Use sinal com a mão" | O ministrante aparece offline |
| O operador perde a conexão | Aviso "Operador offline", e o envio é permitido | Indicador vermelho. Ao voltar, recebe os pendentes que ainda não expiraram |
| A internet cai para os dois | Volta-se aos sinais com a mão | O mesmo |

---

## 6. Segurança e acesso

- Cada aparelho recebe uma identidade **anônima** do Firebase (Anonymous Auth), sem cadastro e sem senha.
- **Só aparelhos aprovados** leem a sessão e enviam ou atualizam pedidos. Isso é garantido pelas regras do Firestore, não apenas pela interface.
- Aparelho do ministrante: só **cria** pedidos e só altera a intensidade ou anula **os próprios** pedidos.
- Aparelho do operador: lê tudo, marca FEITO, prepara o culto, aprova e remove aparelhos.
- Um aparelho desconhecido nunca passa da tela "aguardando aprovação". Um link vazado não serve para nada.
- **Limitação aceita:** se o navegador do aparelho tiver os dados apagados, a identidade anônima se perde, e o aparelho precisa ser aprovado de novo.

---

## 7. Arquitetura técnica

### 7.1 Visão geral

```
 Celular do ministrante (PWA)          Celular do operador (PWA)
          │  cria/atualiza pedidos           ▲ escuta em tempo real
          ▼                                  │
   ┌─────────────────────────────────────────────┐
   │  Firebase NOVO (projeto "som-altar")        │
   │  Auth anônima + Firestore (tempo real)      │
   └─────────────────────────────────────────────┘
                        ▲
                        │ leitura única ao preparar o culto
   ┌─────────────────────────────────────────────┐
   │  Firebase ANTIGO (escala-igreja)            │
   │  coleções `escalas` e `cultos_extras`       │
   └─────────────────────────────────────────────┘
```

### 7.2 Decisões técnicas

| Tema | Decisão | Motivo |
|---|---|---|
| Plataforma | **PWA** (web instalável) | Android e iOS sem lojas, com uma única base de código |
| Frontend | **React 18 + Vite** | É a mesma stack do site de escalas, que você já conhece |
| Repositório | **Novo** (`som-altar`) | Isolamento do site de escalas |
| Backend | **Projeto Firebase novo** (plano gratuito Spark) | Isola a cota do site de escalas, sem servidor próprio |
| Tempo real | **Firestore `onSnapshot`** | Entrega em menos de 1 s, com reconexão automática |
| Hospedagem | **GitHub Pages** via GitHub Actions | É o mesmo processo de deploy do site de escalas |
| Escala | Leitura **única** do projeto antigo, ao preparar o culto | Cerca de 10 leituras por culto no projeto antigo |
| Tela acesa | **Screen Wake Lock API** | Suportada no Android (Chrome) e no iOS 16.4+ |
| Vibração | `navigator.vibrate` quando existir | Só no Android; no iOS o alerta é só visual |
| Rede local | **Não na v1** | Exigiria um servidor na igreja e certificado local; fica como evolução |

### 7.3 Modelo de dados (Firestore novo)

```
config/geral
  codigoAtivacao (só para criar o 1º operador; lido apenas pelas regras)
  expiracaoSegundos: 120

fontes/{fonteId}
  tipo: "voz" | "instrumento" | "geral"
  nome: "Fio verde" | "TECLADO" | "GERAL"
  cor: "#2ecc71"
  retorno: "pastor" | "musicos"          (só vozes)
  vagaEscala: "MINISTRANTE" | "BVOCAL 1" | null
  ordem: 3
  ativa: true

aparelhos/{uid}
  papel: "ministrante" | "operador"
  nome: "CRIS"
  status: "pendente" | "aprovado"
  criadoEm, aprovadoEm, aprovadoPor

sessoes/{sessaoId}                       (um por culto)
  data: "2026-12-13", turno: "noite", nomeCulto
  status: "ativa" | "encerrada"
  atribuicoes: { [fonteId]: "ROSE" | "Pastor" | null }
  ministranteFonteId: "sf-verde"
  iniciadaEm, encerraEm

sessoes/{sessaoId}/pedidos/{pedidoId}
  fonteId, acao: "volume" | "retorno" | "pa" | "microfonia"
  sentido: "+" | "-" | null
  intensidade: 1..3
  retornoDestino: "pastor" | "musicos" | null
  remetenteUid, remetenteNome
  status: "pendente" | "feito" | "anulado"
  criadoEm, atualizadoEm, feitoEm
```

- A expiração é **calculada no cliente** a partir de `atualizadoEm`, sem processamento no servidor (o plano gratuito não tem Cloud Functions).
- A presença (ministrante ou operador online) vem de um campo `vistoEm` em `aparelhos/{uid}`, atualizado a cada 20 s enquanto o app está aberto. Um aparelho é considerado offline se `vistoEm` tiver mais de 45 s.

### 7.4 Consumo estimado
Um culto com cerca de 50 pedidos e 2 aparelhos, com presença a cada 20 s durante 4 h, gera em torno de 2–3 mil escritas e poucas mil leituras. O plano gratuito permite 20 mil escritas e 50 mil leituras **por dia**, então há uma margem de mais de 5 vezes, mesmo em domingo com 2 cultos.

### 7.5 Mudança necessária no projeto antigo
Uma regra de **leitura pública** nas coleções `escalas` e `cultos_extras`, para o app de som ler sem login.
**Risco aceito:** os nomes da escala ficam legíveis para quem souber o ID do projeto. Mitigação possível no futuro: restringir a leitura a `ministerioId == "louvor"`.

---

## 8. Requisitos não funcionais

- **Latência:** menos de 1 s do toque do ministrante até o alerta do operador, em Wi-Fi normal.
- **Compatibilidade:** Android 9+ com Chrome; iOS 16.4+ com Safari (PWA instalado).
- **Legibilidade:** a tela do operador precisa ser legível a 1,5 m. Nome da fonte com pelo menos 24 px, e alto contraste.
- **Alvos de toque:** pelo menos 64 px na tela do ministrante.
- **Tema escuro** nas duas telas, para não iluminar o palco nem a cabine.
- **Idioma:** português.

---

## 9. Limitações conhecidas

- Depende da internet. Se ela cair, a comunicação volta a ser por sinais.
- No iOS não há vibração, e o alerta é só visual.
- Com o PWA em segundo plano ou com a tela bloqueada, o operador não recebe nada. A tela precisa ficar aberta.
- O ministrante substituto precisa ter o aparelho aprovado antes do culto.

## 10. Evoluções futuras (fora da v1)

1. **Smartwatch** vibrando no pulso do operador, a solução definitiva para o problema de atenção.
2. **Modo rede local**, se as quedas de internet se mostrarem reais.
3. **Pedidos de back vocals**, se houver demanda.
4. **Relatórios** de pedidos por culto e por fonte, por exemplo para identificar um microfone com problema recorrente.
5. Mensagens rápidas pré-definidas ("pode começar", "aguarda").

---

## 11. Registro de decisões

| # | Decisão |
|---|---|
| 1 | Problemas a resolver: atenção do operador e clareza do pedido |
| 2 | Mesa analógica, sem integração |
| 3 | Operador usa o celular num suporte, com tela sempre acesa |
| 4 | Alerta visual: pisca 3 s e depois fica destacado; operador sem fone |
| 5 | Celular do ministrante fica no púlpito |
| 6 | Instrumentos em aba separada, com lista editável |
| 7 | Duas mixagens de retorno: Pastor e Músicos |
| 8 | Um toque do operador marca FEITO, e o ministrante vê ✓ |
| 9 | Toque repetido sobe a intensidade, e o toque oposto anula |
| 10 | Símbolos + e − (no lugar de ▲ e ▼) |
| 11 | Internet + Firestore; offline bloqueia o envio; expiração em 2 min |
| 12 | Microfones seguem a vaga da escala (Ministrante → S/F verde, BV1–4 → com fio) |
| 13 | S/F vermelho é do pastor por padrão e pode ser reatribuído |
| 14 | **Só o ministrante envia pedidos** |
| 15 | Tela do ministrante: cartões coloridos + painel (2 toques) |
| 16 | Tela do operador: mapa fixo do palco |
| 17 | RETORNO vai sempre para o retorno do microfone do ministrante |
| 18 | Instrumentos: TECLADO e BAIXO/VIOLÃO; bateria fora |
| 19 | Cartão GERAL: MICROFONIA (1 toque, alerta especial), PA +/− |
| 20 | Sem senha: aprovação única do aparelho pelo operador, com opção de remover |
| 21 | Sem servidor local na v1 |
| 22 | Repositório novo e projeto Firebase novo |
| 23 | Leitura mínima da escala do projeto antigo, ao preparar o culto |

### Decisões que tomei sozinho (revise)
- Expiração de 2 min; pisca de 3 s; painel aberto por 5 s; intensidade máxima 3.
- Toque oposto **reduz** a intensidade em 1, em vez de anular tudo de uma vez.
- VOLUME e RETORNO da mesma fonte são pedidos independentes.
- Envio permitido mesmo com o operador offline (com aviso).
- O ministrante digita o nome no primeiro acesso, e qualquer ministrante aprovado pode enviar no culto ativo.
- O primeiro operador se ativa com um código; os seguintes são aprovados por outro operador.
- A sessão expira 1 h após o fim do culto.
- Histórico só do último culto, sem relatórios.
- Leitura pública da escala no projeto antigo (risco de exposição de nomes).
- Nome do repositório e do projeto: `som-altar` (provisório).
