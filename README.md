# Som do Palco

PWA para o ministrante pedir ajustes de som (volume, retorno, PA, microfonia) ao operador da mesa, em tempo real.

- **Especificação:** [docs/especificacao.md](docs/especificacao.md)
- **Plano de implementação:** [docs/superpowers/plans/2026-12-13-som-palco.md](docs/superpowers/plans/2026-12-13-som-palco.md)

| Camada | Stack |
|---|---|
| Frontend | React 18 + Vite (PWA) |
| Tempo real | Firebase **novo** (Auth anônima + Firestore) |
| Escala | Leitura única do Firebase do `escala-igreja` |
| Deploy | GitHub Actions → GitHub Pages |

## Desenvolvimento

```bash
npm install
cp .env.example .env      # preencha as credenciais
npm run dev
```

### Testes

```bash
npm test          # lógica e telas (Vitest)
npm run test:emu  # regras de segurança e serviços, no emulador do Firebase
```

O emulador exige **Java 11+**. O `firebase-tools` está fixado na versão 13 porque a versão atual exige Java 21+. Se você instalar o JDK 21+, pode atualizar com `npm i -D firebase-tools@latest`.

Para rodar o app inteiro localmente contra o emulador:

```bash
npx firebase emulators:start --only firestore,auth --project demo-som-palco
# em outro terminal, com VITE_USE_EMULATOR=true e VITE_FIREBASE_PROJECT_ID=demo-som-palco no .env:
npm run dev
```

## Configuração (uma única vez)

### 1. Criar o projeto Firebase novo
1. No [console do Firebase](https://console.firebase.google.com/), crie um projeto (por exemplo, `som-palco`) no plano gratuito **Spark**.
2. Em **Authentication → Método de login**, ative **Anônimo**.
3. Em **Firestore Database**, crie o banco em modo de produção (região `southamerica-east1`).
4. Em **Configurações do projeto → Seus apps**, adicione um app **Web** e copie as credenciais para o `.env` (`VITE_FIREBASE_*`).
5. Publique as regras de segurança:
   ```bash
   npx firebase login
   npx firebase deploy --only firestore:rules --project <id-do-projeto>
   ```
6. Crie o **código de ativação** do primeiro operador. No console do Firestore, crie a coleção `config`, o documento `ativacao` e o campo `codigo` (string), por exemplo `"4821"`. Esse documento nunca é lido pelo app; só as regras o consultam. Depois que o primeiro operador estiver ativo, **apague o documento `config/ativacao`** (ou troque o código): os próximos operadores são aprovados pela tela de Configuração.

### 2. Liberar a leitura da escala no projeto antigo
No console do Firebase do **escala-igreja**, em Firestore → Regras, acrescente dentro de `match /databases/{database}/documents { ... }`:

```
match /escalas/{id} {
  allow read: if resource.data.ministerioId == "louvor";
}
match /cultos_extras/{id} {
  allow read: if resource.data.ministerioId == "louvor";
}
```

Se já existir uma regra para essas coleções, junte as duas com `||` em vez de substituir. Copie as credenciais web do projeto antigo para `VITE_ESCALA_*`.

> Risco aceito (spec §7.5): os nomes da escala do Louvor ficam legíveis para quem souber o ID do projeto.

### 3. Publicar no GitHub Pages
1. Crie o repositório `som-palco` no GitHub e faça o push da branch `main`.
2. Em **Settings → Secrets and variables → Actions**, cadastre todos os `VITE_FIREBASE_*` e `VITE_ESCALA_*`.
3. Em **Settings → Pages**, use a branch `gh-pages` como fonte.
4. Cada push na `main` roda os testes e publica em `https://<usuario>.github.io/som-palco/`.
5. No Firebase novo, em **Authentication → Configurações → Domínios autorizados**, adicione `<usuario>.github.io`.

## Primeiro uso

1. **Operador:** abre o link, toca em "Sou o operador", digita o nome e o código de ativação. As fontes padrão são criadas automaticamente.
2. **Ministrante:** abre o link, toca em "Sou o ministrante" e digita o nome. O aparelho fica "aguardando aprovação".
3. **Operador:** em Configuração → Aparelhos, toca em **Aprovar**.
4. **Antes de cada culto:** o operador revisa "Preparar culto" e toca em **Iniciar culto**.
5. Instale o app na tela inicial dos dois celulares. No iPhone, use o Safari: Compartilhar → Adicionar à Tela de Início.
